'use client';

import React from 'react';
import { PRESETS, VIEW_MODES, type ToolState, type ViewMode } from '../types';

interface ToolbarProps {
  state: ToolState;
  canUndo: boolean;
  canRedo: boolean;
  onPreset: (id: string) => void;
  onClear: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onView: (view: ViewMode) => void;
  onCopyHtml: () => void;
  onToggleSync: () => void;
}

const viewLabels: Record<ViewMode, string> = {
  split: 'Split',
  editor: 'Editor',
  preview: 'Preview',
};

const buttonClass =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700';

export const Toolbar: React.FC<ToolbarProps> = ({
  state,
  canUndo,
  canRedo,
  onPreset,
  onClear,
  onUndo,
  onRedo,
  onView,
  onCopyHtml,
  onToggleSync,
}) => {
  return (
    <div
      className="flex flex-wrap items-center gap-2 border-b border-gray-200 bg-white px-3 py-2.5 dark:border-gray-800 dark:bg-gray-900"
      data-testid="tool-toolbar"
    >
      <div className="flex items-center gap-1.5" role="group" aria-label="Undo and redo">
        <button
          type="button"
          className={buttonClass}
          onClick={onUndo}
          disabled={!canUndo}
          data-testid="btn-undo"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          ↶ Undo
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={onRedo}
          disabled={!canRedo}
          data-testid="btn-redo"
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
        >
          ↷ Redo
        </button>
      </div>

      <div className="flex items-center gap-1.5" role="group" aria-label="View mode">
        {VIEW_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={state.view === mode}
            onClick={() => onView(mode)}
            data-testid={`view-${mode}`}
            className={`${buttonClass} ${
              state.view === mode
                ? '!border-violet-500 !bg-violet-50 !text-violet-800 dark:!bg-violet-900/40 dark:!text-violet-100'
                : ''
            }`}
          >
            {viewLabels[mode]}
          </button>
        ))}
      </div>

      <label className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
        <select
          value={state.preset}
          onChange={(e) => onPreset(e.target.value)}
          data-testid="preset-select"
          aria-label="Load sample preset"
          className="max-w-44 cursor-pointer bg-transparent text-sm focus:outline-none"
        >
          <option value="">Samples…</option>
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className={buttonClass}
        onClick={onClear}
        data-testid="btn-clear"
        title="Clear the editor"
        aria-label="Clear the editor"
      >
        Clear
      </button>

      <button
        type="button"
        className={buttonClass}
        onClick={onToggleSync}
        aria-pressed={state.syncScroll}
        data-testid="btn-sync-scroll"
        title="Sync scroll between editor and preview (S)"
        aria-label="Toggle sync scroll"
      >
        {state.syncScroll ? '🔗 Sync scroll on' : '🔓 Sync scroll off'}
      </button>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          className={`${buttonClass} !bg-violet-500 !text-white hover:!bg-violet-600 dark:hover:!bg-violet-600`}
          onClick={onCopyHtml}
          data-testid="btn-copy-html"
          title="Copy rendered HTML (C)"
          aria-label="Copy rendered HTML"
        >
          Copy HTML
        </button>
      </div>
    </div>
  );
};
