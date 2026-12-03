# Markdown Editor

Write Markdown, watch styled HTML render — instantly. A 100% client-side editor with a live two-pane view, GitHub-flavored syntax and shareable URLs.

**Live:** [markdown-editor.itsjust.tools](https://markdown-editor.itsjust.tools)

## Features

- **Live two-pane editor** — edit Markdown on the left, watch the styled preview on the right in real time (toggle with `P`, cycle views with `V`)
- **GitHub-flavored Markdown** — headings with anchors, tables, task lists, strikethrough, autolinks, blockquotes and fenced code blocks with language labels
- **Document outline** — headings become a clickable table of contents in the sidebar, with live word/character/line statistics
- **Undo/redo** — full editing history (`Ctrl+Z` / `Ctrl+Shift+Z`)
- **Formatting shortcuts** — wrap the selection in bold, italic or a link (`Ctrl+B`, `Ctrl+I`, `Ctrl+K`)
- **Copy HTML** — grab the rendered HTML to the clipboard with one click or `C`
- **Sync scroll** — keep editor and preview scrolled in lockstep (toggle with `S`)
- **Sample presets** — load a getting-started guide, a feature tour or a full release-notes document
- **Shareable URLs** — the document is compressed into the URL (lz-string) and restored on load
- **Import/export** — open and save your document as JSON
- **100% client-side** — everything runs locally in your browser; your text is never uploaded

## Keyboard shortcuts

| Key                       | Action                         |
| ------------------------- | ------------------------------ |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo                    |
| `P`                       | Toggle preview                 |
| `V`                       | Cycle split / editor / preview |
| `C`                       | Copy rendered HTML             |
| `S`                       | Toggle sync scroll             |
| `Ctrl+B` / `Ctrl+I`       | Bold / italic selection        |
| `Ctrl+K`                  | Insert a link                  |

Shortcuts are ignored while you are typing, except the `Ctrl+B` / `Ctrl+I` / `Ctrl+K` formatting shortcuts.

## Development

```bash
npm install
npm run build -w @itsjust/core   # build shared core first
npm run dev
npm test
npm run test:e2e
```

## Deployment

```bash
docker build -t itsjust-markdown-editor .
docker run -p 3000:3000 itsjust-markdown-editor
```

## License

MIT
