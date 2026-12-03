/**
 * Zero-dependency, deterministic Markdown → HTML converter.
 *
 * Supports: ATX + setext headings (with GitHub-style ids), fenced code
 * blocks (``` and ~~~), blockquotes, ordered/unordered (including nested)
 * lists, GFM task lists, tables with alignment, thematic breaks, HTML
 * entity escaping, and the inline constructs: images, links, autolinks,
 * bold, italic, strikethrough and inline code.
 */

export interface TocHeading {
  depth: number;
  id: string;
  text: string;
}

export interface DocumentStats {
  characters: number;
  words: number;
  lines: number;
  headings: number;
  codeBlocks: number;
  lists: number;
  tables: number;
  blockquotes: number;
  images: number;
  links: number;
}

export interface ConversionResult {
  html: string;
  toc: TocHeading[];
  stats: DocumentStats;
}

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})\s*(.*)$/;
const ATX_RE = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const SETEXT_RE = /^ {0,3}(=+|-+)\s*$/;
const THEMATIC_RE = /^ {0,3}((-\s*){3,}|(_\s*){3,}|(\*\s*){3,})$/;
const UL_RE = /^(\s*)([-*+])\s+(.*)$/;
const OL_RE = /^(\s*)(\d{1,9})[.)]\s+(.*)$/;
const QUOTE_RE = /^(\s*)>\s?(.*)$/;

interface InlineCounts {
  images: number;
  links: number;
}

/** Escape the five characters that are special in HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Turn raw link/anchor text into a kebab-case GitHub-style slug. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/<[^>]*>/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

/** Deduplicate slugs: first "a" stays, the second becomes "a-1". */
function uniqueId(base: string, seen: Map<string, number>): string {
  if (!base) return 'section';
  const count = seen.get(base) ?? 0;
  seen.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

/** Strip inline constructs so heading/TOC text is plain. */
function stripInline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~]([^*_~]+)[*_~]/g, '$1')
    .trim();
}

/**
 * Render inline Markdown. Code spans are extracted first so no other
 * inline construct is applied inside them.
 */
export function renderInline(input: string, counts?: InlineCounts): string {
  const codeSpans: string[] = [];
  let text = input.replace(/`([^`]+)`/g, (_, code: string) => {
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });

  text = escapeHtml(text);

  text = text.replace(
    /!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g,
    (_m, alt: string, src: string, title?: string) => {
      if (counts) counts.images += 1;
      const titleAttr = title ? ` title="${title}"` : '';
      return `<img src="${src}" alt="${alt}"${titleAttr} />`;
    }
  );

  text = text.replace(
    /\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g,
    (_m, label: string, href: string, title?: string) => {
      if (counts) counts.links += 1;
      const titleAttr = title ? ` title="${title}"` : '';
      return `<a href="${href}"${titleAttr}>${label}</a>`;
    }
  );

  text = text.replace(
    /(^|[\s(])(https?:\/\/[^\s<>()]+[^\s<>().,:;!?])/g,
    (_m, pre: string, url: string) => {
      if (counts) counts.links += 1;
      return `${pre}<a href="${url}">${url}</a>`;
    }
  );

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  text = text.replace(/(^|[^\w_])_([^_\s][^_]*?)_(?!\w)/g, '$1<em>$2</em>');
  text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  text = text.replace(/\u0000(\d+)\u0000/g, (_m, idx: string) => codeSpans[Number(idx)] ?? '');

  return text;
}

/** Split a table row into trimmed cells (without outer pipes). */
function splitRow(line: string): string[] {
  let row = line.trim();
  if (row.startsWith('|')) row = row.slice(1);
  if (row.endsWith('|')) row = row.slice(0, -1);
  return row.split('|').map((c) => c.trim());
}

/** Parse the alignment row; returns null when it is not an alignment row. */
function parseAlignments(line: string): ('left' | 'center' | 'right')[] | null {
  const cells = splitRow(line);
  if (cells.length === 0) return null;
  const aligns: ('left' | 'center' | 'right')[] = [];
  for (const cell of cells) {
    const c = cell.trim();
    if (!/^:?-+:?$/.test(c)) return null;
    aligns.push(
      c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : 'left'
    );
  }
  return aligns;
}

function isTableSeparator(line: string): boolean {
  return line.includes('|') && parseAlignments(line) !== null && /^[\s:|-]+$/.test(line);
}

interface ListItem {
  content: string;
  continuation: string[];
  depth: number;
  ordered: boolean;
  start?: number;
}

/**
 * Convert a Markdown document to HTML plus table-of-contents and stats.
 * Pure and deterministic: the same input always yields the same output.
 */
export function convertMarkdown(markdown: string): ConversionResult {
  const source = markdown.replace(/\r\n?/g, '\n');
  const lines = source.split('\n');
  const out: string[] = [];
  const toc: TocHeading[] = [];
  const seen = new Map<string, number>();

  const stats: DocumentStats = {
    characters: source.length,
    words: (source.match(/\S+/g) ?? []).length,
    lines: lines.length,
    headings: 0,
    codeBlocks: 0,
    lists: 0,
    tables: 0,
    blockquotes: 0,
    images: 0,
    links: 0,
  };
  const counts: InlineCounts = { images: 0, links: 0 };

  const paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length) {
      const text = paragraph.join('\n').trim();
      if (text) out.push(`<p>${renderInline(text, counts)}</p>`);
      paragraph.length = 0;
    }
  };

  /**
   * Render the run of list items at `depth` starting at `startIdx`.
   * Returns the HTML and the index of the first item after the run, so
   * callers can skip over nested sub-lists.
   */
  const buildItems = (
    startIdx: number,
    depth: number,
    items: ListItem[]
  ): { html: string; next: number } => {
    if (startIdx >= items.length || items[startIdx]!.depth !== depth) {
      return { html: '', next: startIdx };
    }
    const ordered = items[startIdx]!.ordered;
    const start = items[startIdx]!.start;
    stats.lists += 1;
    const tag = ordered ? 'ol' : 'ul';
    const startAttr = ordered && start && start !== 1 ? ` start="${start}"` : '';
    const parts: string[] = [];
    let k = startIdx;
    while (k < items.length && items[k]!.depth === depth) {
      const item = items[k]!;
      const task = item.content.match(/^\[( |x|X)\]\s+(.*)$/);
      let inner = task
        ? `<input type="checkbox" disabled${
            task[1]!.toLowerCase() === 'x' ? ' checked' : ''
          } /> ${renderInline(task[2] ?? '', counts)}`
        : renderInline(item.content, counts);
      if (item.continuation.length) {
        inner += `<p>${renderInline(item.continuation.join(' '), counts)}</p>`;
      }
      let next = k + 1;
      if (next < items.length && items[next]!.depth > depth) {
        const nested = buildItems(next, items[next]!.depth, items);
        inner += nested.html;
        next = nested.next;
      }
      parts.push(`<li>${inner}</li>`);
      k = next;
    }
    return { html: `<${tag}${startAttr}>${parts.join('')}</${tag}>`, next: k };
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (line.trim() === '') {
      flushParagraph();
      i += 1;
      continue;
    }

    // Fenced code block
    const fence = line.match(FENCE_RE);
    if (fence) {
      flushParagraph();
      stats.codeBlocks += 1;
      const fenceChar = (fence[1] ?? '```')[0] ?? '`';
      const fenceLen = (fence[1] ?? '').length;
      const lang = (fence[2] ?? '').trim().split(/\s+/)[0] ?? '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const l = lines[i] ?? '';
        const close = l.match(FENCE_RE);
        if (
          close &&
          (close[1] ?? '').length >= fenceLen &&
          (close[1] ?? '')[0] === fenceChar &&
          (close[2] ?? '').trim() === ''
        ) {
          i += 1;
          break;
        }
        codeLines.push(l);
        i += 1;
      }
      const code = escapeHtml(codeLines.join('\n'));
      const langClass = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      out.push(`<pre><code${langClass}>${code}</code></pre>`);
      continue;
    }

    // Thematic break
    if (THEMATIC_RE.test(line)) {
      flushParagraph();
      out.push('<hr />');
      i += 1;
      continue;
    }

    // ATX heading
    const atx = line.match(ATX_RE);
    if (atx) {
      flushParagraph();
      stats.headings += 1;
      const depth = (atx[1] ?? '').length;
      const rawText = atx[2] ?? '';
      const id = uniqueId(slugify(stripInline(rawText)), seen);
      toc.push({ depth, id, text: stripInline(rawText) });
      out.push(`<h${depth} id="${id}">${renderInline(rawText, counts)}</h${depth}>`);
      i += 1;
      continue;
    }

    // Setext heading (paragraph line + underline)
    if (paragraph.length && SETEXT_RE.test(line)) {
      const depth = line.trim()[0] === '=' ? 1 : 2;
      const rawText = paragraph.join(' ');
      flushParagraph();
      stats.headings += 1;
      const id = uniqueId(slugify(stripInline(rawText)), seen);
      toc.push({ depth, id, text: stripInline(rawText) });
      out.push(`<h${depth} id="${id}">${renderInline(rawText, counts)}</h${depth}>`);
      i += 1;
      continue;
    }

    // Blockquote
    if (QUOTE_RE.test(line)) {
      flushParagraph();
      stats.blockquotes += 1;
      const inner: string[] = [];
      while (i < lines.length) {
        const l = lines[i] ?? '';
        const q = l.match(QUOTE_RE);
        if (q) {
          inner.push(q[2] ?? '');
          i += 1;
        } else if (l.trim() !== '' && inner.length) {
          // Lazy continuation line inside the quote
          inner.push(l.trim());
          i += 1;
        } else {
          break;
        }
      }
      out.push(`<blockquote>${convertMarkdown(inner.join('\n')).html}</blockquote>`);
      continue;
    }

    // Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1] ?? '')) {
      flushParagraph();
      stats.tables += 1;
      const headerCells = splitRow(line);
      const aligns = parseAlignments(lines[i + 1] ?? '') ?? [];
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim() !== '') {
        rows.push(splitRow(lines[i] ?? ''));
        i += 1;
      }
      const alignAttr = (idx: number): string => {
        const a = aligns[idx];
        return a ? ` style="text-align:${a}"` : '';
      };
      const thead = `<thead><tr>${headerCells
        .map((c, idx) => `<th${alignAttr(idx)}>${renderInline(c, counts)}</th>`)
        .join('')}</tr></thead>`;
      const tbody =
        rows.length > 0
          ? `<tbody>${rows
              .map(
                (row) =>
                  `<tr>${row
                    .map((c, idx) => `<td${alignAttr(idx)}>${renderInline(c, counts)}</td>`)
                    .join('')}</tr>`
              )
              .join('')}</tbody>`
          : '';
      out.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    // List (gather consecutive list/continuation lines, then render nested)
    if (UL_RE.test(line) || OL_RE.test(line)) {
      flushParagraph();
      const items: ListItem[] = [];
      while (i < lines.length) {
        const l = lines[i] ?? '';
        if (l.trim() === '') {
          const after = lines[i + 1] ?? '';
          if (UL_RE.test(after) || OL_RE.test(after)) {
            i += 1;
            continue;
          }
          break;
        }
        const mUl = l.match(UL_RE);
        const mOl = l.match(OL_RE);
        // A list of the other type at the same indent starts a new list.
        if (items.length) {
          const prev = items[items.length - 1]!;
          const depthNow = mUl ? (mUl[1] ?? '').length : mOl ? (mOl[1] ?? '').length : -1;
          const typeChanged = (mUl && prev.ordered) || (mOl && !prev.ordered);
          if (typeChanged && depthNow === prev.depth) break;
        }
        if (mUl) {
          items.push({
            content: (mUl[3] ?? '').trim(),
            continuation: [],
            depth: (mUl[1] ?? '').length,
            ordered: false,
          });
          i += 1;
        } else if (mOl) {
          items.push({
            content: (mOl[3] ?? '').trim(),
            continuation: [],
            depth: (mOl[1] ?? '').length,
            ordered: true,
            start: Number(mOl[2]),
          });
          i += 1;
        } else if (/^\s+\S/.test(l)) {
          // Continuation line of the previous item
          const last = items[items.length - 1];
          if (last) last.continuation.push(l.trim());
          i += 1;
        } else {
          break;
        }
      }
      if (items.length) {
        const built = buildItems(0, items[0]!.depth, items);
        out.push(built.html);
      }
      continue;
    }

    // Paragraph line
    paragraph.push(line);
    i += 1;
  }
  flushParagraph();

  stats.images = counts.images;
  stats.links = counts.links;

  return {
    html: out.join('\n'),
    toc,
    stats,
  };
}
