'use client';

import React from 'react';
import { convertMarkdown } from '../convert';
import type { ToolState } from '../types';

interface CanvasProps {
  state: ToolState;
  onMarkdownChange: (markdown: string) => void;
  onCopyHtml: () => void;
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
}

const PREVIEW_STYLES = `
.md-preview { font-size: 15px; line-height: 1.65; color: #1f2937; word-wrap: break-word; }
.md-preview h1, .md-preview h2, .md-preview h3, .md-preview h4, .md-preview h5, .md-preview h6 {
  font-weight: 600; margin: 1.2em 0 0.5em; line-height: 1.3; scroll-margin-top: 1rem; }
.md-preview h1 { font-size: 1.7em; border-bottom: 1px solid #e5e7eb; padding-bottom: 0.3em; }
.md-preview h2 { font-size: 1.4em; border-bottom: 1px solid #e5e7eb; padding-bottom: 0.25em; }
.md-preview h3 { font-size: 1.17em; }
.md-preview p { margin: 0.6em 0; }
.md-preview a { color: #7c3aed; text-decoration: underline; }
.md-preview ul, .md-preview ol { margin: 0.6em 0; padding-left: 1.6em; }
.md-preview li { margin: 0.2em 0; }
.md-preview li input[type="checkbox"] { margin-right: 0.45em; }
.md-preview blockquote {
  margin: 0.8em 0; padding: 0.2em 1em; border-left: 3px solid #c4b5fd;
  color: #4b5563; background: rgba(139, 92, 246, 0.06); }
.md-preview pre {
  background: #0f172a; color: #e2e8f0; padding: 1em; border-radius: 8px;
  overflow-x: auto; font-size: 13px; line-height: 1.5; margin: 0.8em 0; }
.md-preview code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  background: rgba(139, 92, 246, 0.12); padding: 0.15em 0.4em; border-radius: 4px; font-size: 0.9em; }
.md-preview pre code { background: transparent; padding: 0; font-size: inherit; }
.md-preview table { border-collapse: collapse; margin: 0.8em 0; width: 100%; font-size: 14px; }
.md-preview th, .md-preview td { border: 1px solid #d1d5db; padding: 0.4em 0.7em; }
.md-preview th { background: rgba(139, 92, 246, 0.08); font-weight: 600; }
.md-preview hr { border: none; border-top: 1px solid #d1d5db; margin: 1.4em 0; }
.md-preview img { max-width: 100%; border-radius: 6px; }
.md-preview del { color: #6b7280; }
[data-theme='dark'] .md-preview { color: #e5e7eb; }
[data-theme='dark'] .md-preview h1, [data-theme='dark'] .md-preview h2 {
  border-bottom-color: #374151; }
[data-theme='dark'] .md-preview a { color: #a78bfa; }
[data-theme='dark'] .md-preview blockquote {
  border-left-color: #7c3aed; color: #cbd5e1; background: rgba(139, 92, 246, 0.1); }
[data-theme='dark'] .md-preview code { background: rgba(139, 92, 246, 0.22); }
[data-theme='dark'] .md-preview th, [data-theme='dark'] .md-preview td {
  border-color: #374151; }
[data-theme='dark'] .md-preview th { background: rgba(139, 92, 246, 0.16); }
[data-theme='dark'] .md-preview hr { border-top-color: #374151; }
`;

export const Canvas: React.FC<CanvasProps> = ({ state, onMarkdownChange, editorRef }) => {
  const localEditorRef = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    editorRef.current = localEditorRef.current;
  });
  const previewRef = React.useRef<HTMLDivElement>(null);
  const syncSourceRef = React.useRef<'editor' | 'preview' | null>(null);

  const result = React.useMemo(() => convertMarkdown(state.markdown), [state.markdown]);

  const syncScrollFrom = (source: 'editor' | 'preview') => {
    if (!state.syncScroll) return;
    const editor = editorRef.current;
    const preview = previewRef.current;
    if (!editor || !preview) return;
    if (syncSourceRef.current === source) return;
    syncSourceRef.current = source;
    const src = source === 'editor' ? editor : preview;
    const dst = source === 'editor' ? preview : editor;
    const srcMax = Math.max(1, src.scrollHeight - src.clientHeight);
    const dstMax = Math.max(1, dst.scrollHeight - dst.clientHeight);
    dst.scrollTop = (src.scrollTop / srcMax) * dstMax;
    window.setTimeout(() => {
      if (syncSourceRef.current === source) syncSourceRef.current = null;
    }, 120);
  };

  const view = state.view;
  const showEditor = view !== 'preview';
  const showPreview = view !== 'editor';

  return (
    <div className="flex h-full min-h-0 flex-col p-4" data-testid="markdown-canvas">
      <style>{PREVIEW_STYLES}</style>
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        {showEditor ? (
          <div className="flex min-h-0 flex-col rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between border-b border-gray-200 px-3 py-1.5 dark:border-gray-800">
              <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Markdown
              </span>
              <span
                className="text-xs text-gray-500 dark:text-gray-400"
                data-testid="editor-char-count"
              >
                {state.markdown.length} chars
              </span>
            </div>
            <textarea
              ref={localEditorRef}
              value={state.markdown}
              onChange={(e) => onMarkdownChange(e.target.value)}
              onScroll={() => syncScrollFrom('editor')}
              spellCheck={false}
              data-testid="markdown-editor-input"
              aria-label="Markdown source editor"
              placeholder="Type Markdown here…"
              className="min-h-0 w-full flex-1 resize-none bg-transparent p-4 font-mono text-sm leading-6 text-gray-900 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-violet-500 dark:text-gray-100"
            />
          </div>
        ) : null}
        {showPreview ? (
          <div
            ref={previewRef}
            onScroll={() => syncScrollFrom('preview')}
            data-testid="markdown-preview"
            className="min-h-0 overflow-y-auto rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900"
          >
            <div className="md-preview" dangerouslySetInnerHTML={{ __html: result.html || '' }} />
            {state.markdown.trim() === '' ? (
              <p className="text-sm text-gray-500 dark:text-gray-400" data-testid="preview-empty">
                The rendered document will appear here.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
