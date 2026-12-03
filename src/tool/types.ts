export type ViewMode = 'split' | 'editor' | 'preview';

export interface Preset {
  id: string;
  label: string;
  description: string;
  markdown: string;
}

export interface ToolState {
  /** Raw Markdown source in the editor pane. */
  markdown: string;
  /** Pane layout: side-by-side, editor only, or preview only. */
  view: ViewMode;
  /** Keep editor and preview scroll positions in sync. */
  syncScroll: boolean;
  /** Currently selected sample preset id (cleared once edited). */
  preset: string;
}

export const VIEW_MODES: ViewMode[] = ['split', 'editor', 'preview'];

export const EMPTY_STATE: ToolState = {
  markdown: '',
  view: 'split',
  syncScroll: true,
  preset: '',
};

export const PRESETS: Preset[] = [
  {
    id: 'welcome',
    label: 'Getting Started',
    description: 'Headings, emphasis, links and a quote',
    markdown: `# Markdown Editor

Type Markdown on the left — styled HTML appears on the right **instantly**.
Everything runs in your browser; nothing is uploaded.

> Tip: press \`Ctrl+Z\` / \`Ctrl+Shift+Z\` to undo and redo edits, open the
> shortcuts list with \`Ctrl+?\`, or toggle the preview with \`P\`.

## Formatting basics

- **Bold**, *italic* and ~~strikethrough~~
- \`inline code\` and [links](https://itsjust.tools)
- Task lists:

- [x] Live preview
- [x] Shareable URLs
- [ ] Your next idea
`,
  },
  {
    id: 'features',
    label: 'Feature Tour',
    description: 'Tables, code blocks and nested lists',
    markdown: `# Feature Tour

## Tables

| Feature     | Status | Notes                          |
| ----------- | :----: | ------------------------------ |
| Live output |   ✅   | Debounced, instant             |
| Tables      |   ✅   | GFM-style with alignment       |
| Code blocks |   ✅   | Fenced, language labels kept   |

## Fenced Code

\`\`\`js
function greet(name) {
  return \`Hello, \${name}!\`;
}

console.log(greet('world'));
\`\`\`

## Nested Lists

1. Ordered steps
   - With sub-items
   - And more
2. Second step

---

> Horizontal rules, blockquotes and [autolinks](https://example.com) all work too.
`,
  },
  {
    id: 'document',
    label: 'Release Notes',
    description: 'A full document outline',
    markdown: `# Release Notes — v1.0.0

## Overview

The Markdown Editor ships with a complete set of writing tools. This
sample exercises headings, lists, links and code.

## New Features

- Live two-pane editor with sync scroll
- Sample presets and clear/reset
- Copy rendered HTML to the clipboard
- Shareable compressed URLs
- Undo/redo and autosave

### Performance

Rendering is fully client-side and debounced, so the preview stays
responsive even for long documents.

## Changelog

1. Added live preview
2. Added sample presets
3. Added shareable URLs

> Breaking change: none in this release.
`,
  },
];

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

export function stateFromPreset(id: string, keep: Partial<ToolState> = {}): ToolState {
  const preset = presetById(id);
  return {
    ...EMPTY_STATE,
    preset: id,
    markdown: preset?.markdown ?? '',
    ...keep,
  };
}

export const DEFAULT_STATE: ToolState = stateFromPreset('welcome');
