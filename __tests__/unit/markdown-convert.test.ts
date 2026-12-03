import { describe, it, expect } from 'vitest';
import { convertMarkdown, renderInline, escapeHtml, slugify } from '@/tool/convert';

describe('escapeHtml', () => {
  it('escapes the five special characters', () => {
    expect(escapeHtml(`<div class="a">B & 'C' > D</div>`)).toBe(
      '&lt;div class=&quot;a&quot;&gt;B &amp; &#39;C&#39; &gt; D&lt;/div&gt;'
    );
  });
});

describe('slugify', () => {
  it('lowercases, strips punctuation and collapses spaces', () => {
    expect(slugify('Hello, World!')).toBe('hello-world');
    expect(slugify('  Multiple   Spaces  ')).toBe('multiple-spaces');
    expect(slugify('Ünïcode — test')).toBe('ünïcode-test');
    expect(slugify('')).toBe('');
  });
});

describe('renderInline', () => {
  it('renders bold, italic, strikethrough and code', () => {
    expect(renderInline('**bold**')).toBe('<strong>bold</strong>');
    expect(renderInline('*italic*')).toBe('<em>italic</em>');
    expect(renderInline('~~gone~~')).toBe('<del>gone</del>');
    expect(renderInline('`a < b`')).toBe('<code>a &lt; b</code>');
  });

  it('does not apply inline syntax inside code spans', () => {
    expect(renderInline('`**not bold**`')).toBe('<code>**not bold**</code>');
  });

  it('renders links and counts them', () => {
    const counts = { images: 0, links: 0 };
    expect(renderInline('[site](https://itsjust.tools)', counts)).toBe(
      '<a href="https://itsjust.tools">site</a>'
    );
    expect(counts.links).toBe(1);
  });

  it('renders images and counts them', () => {
    const counts = { images: 0, links: 0 };
    expect(renderInline('![logo](/icon.svg)', counts)).toBe('<img src="/icon.svg" alt="logo" />');
    expect(counts.images).toBe(1);
  });

  it('autolinks bare URLs but not inside words', () => {
    expect(renderInline('see https://example.com now')).toBe(
      'see <a href="https://example.com">https://example.com</a> now'
    );
  });

  it('escapes HTML in plain text', () => {
    expect(renderInline('<script>alert(1)</script>')).toBe('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('convertMarkdown — headings', () => {
  it('converts ATX headings with ids and toc entries', () => {
    const r = convertMarkdown('# One\n\n## Two Two\n\n### Deep');
    expect(r.html).toContain('<h1 id="one">One</h1>');
    expect(r.html).toContain('<h2 id="two-two">Two Two</h2>');
    expect(r.toc).toEqual([
      { depth: 1, id: 'one', text: 'One' },
      { depth: 2, id: 'two-two', text: 'Two Two' },
      { depth: 3, id: 'deep', text: 'Deep' },
    ]);
    expect(r.stats.headings).toBe(3);
  });

  it('deduplicates repeated heading ids', () => {
    const r = convertMarkdown('# Same\n\n# Same\n\n# Same');
    expect(r.toc.map((h) => h.id)).toEqual(['same', 'same-1', 'same-2']);
  });

  it('converts setext headings', () => {
    const r = convertMarkdown('Title One\n===\n\nBody\n---');
    expect(r.html).toContain('<h1 id="title-one">Title One</h1>');
    // '---' after a blank line is a thematic break, not a setext underline
    expect(r.html).toContain('<hr />');
    expect(r.html).toContain('<p>Body</p>');
  });
});

describe('convertMarkdown — paragraphs and breaks', () => {
  it('joins soft-wrapped lines into one paragraph', () => {
    const r = convertMarkdown('first line\nsecond line\n\nnext para');
    expect(r.html).toBe('<p>first line\nsecond line</p>\n<p>next para</p>');
  });

  it('renders thematic breaks in all three styles', () => {
    const r = convertMarkdown('---\n\n***\n\n___');
    expect(r.html).toBe('<hr />\n<hr />\n<hr />');
  });

  it('handles empty input', () => {
    const r = convertMarkdown('');
    expect(r.html).toBe('');
    expect(r.stats.words).toBe(0);
    expect(r.stats.lines).toBe(1);
  });
});

describe('convertMarkdown — code blocks', () => {
  it('renders fenced code with language class and escaping', () => {
    const r = convertMarkdown('```js\nif (a < b) { return "x"; }\n```');
    expect(r.html).toBe(
      '<pre><code class="language-js">if (a &lt; b) { return &quot;x&quot;; }</code></pre>'
    );
    expect(r.stats.codeBlocks).toBe(1);
  });

  it('supports tilde fences', () => {
    const r = convertMarkdown('~~~\nplain\n~~~');
    expect(r.html).toBe('<pre><code>plain</code></pre>');
  });

  it('unclosed fence swallows the rest of the document', () => {
    const r = convertMarkdown('```js\nstill\nin code');
    expect(r.html).toContain('still\nin code');
    expect(r.stats.codeBlocks).toBe(1);
  });

  it('headings inside fences are not headings', () => {
    const r = convertMarkdown('```\n# not a heading\n```');
    expect(r.toc).toEqual([]);
    expect(r.html).not.toContain('<h1');
  });
});

describe('convertMarkdown — lists', () => {
  it('renders unordered and ordered lists', () => {
    const r = convertMarkdown('- one\n- two\n\n1. a\n2. b');
    expect(r.html).toBe('<ul><li>one</li><li>two</li></ul>\n<ol><li>a</li><li>b</li></ol>');
  });

  it('keeps ordered list start number', () => {
    const r = convertMarkdown('3. c\n4. d');
    expect(r.html).toBe('<ol start="3"><li>c</li><li>d</li></ol>');
  });

  it('renders nested lists', () => {
    const r = convertMarkdown('- top\n  - sub one\n  - sub two\n- bottom');
    expect(r.html).toBe(
      '<ul><li>top<ul><li>sub one</li><li>sub two</li></ul></li><li>bottom</li></ul>'
    );
  });

  it('renders GFM task lists as disabled checkboxes', () => {
    const r = convertMarkdown('- [x] done\n- [ ] open');
    expect(r.html).toBe(
      '<ul><li><input type="checkbox" disabled checked /> done</li><li><input type="checkbox" disabled /> open</li></ul>'
    );
  });
});

describe('convertMarkdown — tables', () => {
  const table = ['| A | B | C |', '| :-- | :-: | --: |', '| 1 | 2 | 3 |', '| 4 | 5 | 6 |'].join(
    '\n'
  );

  it('renders aligned tables', () => {
    const r = convertMarkdown(table);
    expect(r.html).toContain(
      '<table><thead><tr><th style="text-align:left">A</th><th style="text-align:center">B</th><th style="text-align:right">C</th></tr></thead>'
    );
    expect(r.html).toContain('<td style="text-align:left">1</td>');
    expect(r.html).toContain('<td style="text-align:center">5</td>');
    expect(r.stats.tables).toBe(1);
  });

  it('requires a separator row to be a table', () => {
    const r = convertMarkdown('| only | a | row |');
    expect(r.html).toBe('<p>| only | a | row |</p>');
    expect(r.stats.tables).toBe(0);
  });
});

describe('convertMarkdown — blockquotes and stats', () => {
  it('renders nested blockquote content recursively', () => {
    const r = convertMarkdown('> **bold** quote\n> second line');
    expect(r.html).toBe('<blockquote><p><strong>bold</strong> quote\nsecond line</p></blockquote>');
    expect(r.stats.blockquotes).toBe(1);
  });

  it('computes document stats', () => {
    const doc =
      '# Title\n\nHello **world** [link](https://x.dev) `code`\n\n- item\n\n| a | b |\n| - | - |\n| 1 | 2 |';
    const r = convertMarkdown(doc);
    expect(r.stats.words).toBeGreaterThan(5);
    expect(r.stats.headings).toBe(1);
    expect(r.stats.links).toBe(1);
    expect(r.stats.lists).toBe(1);
    expect(r.stats.tables).toBe(1);
    expect(r.stats.lines).toBe(doc.split('\n').length);
    expect(r.stats.characters).toBe(doc.length);
  });
});
