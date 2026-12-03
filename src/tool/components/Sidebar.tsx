'use client';

import React from 'react';
import type { ConversionResult } from '../convert';

interface SidebarProps {
  result: ConversionResult;
}

const rowClass =
  'flex items-center justify-between rounded-md px-2 py-1.5 text-xs text-gray-700 dark:text-gray-300';

export const Sidebar: React.FC<SidebarProps> = ({ result }) => {
  const { stats, toc } = result;
  const statsRows: Array<[string, number]> = [
    ['Words', stats.words],
    ['Characters', stats.characters],
    ['Lines', stats.lines],
    ['Headings', stats.headings],
    ['Code blocks', stats.codeBlocks],
    ['Lists', stats.lists],
    ['Tables', stats.tables],
    ['Blockquotes', stats.blockquotes],
    ['Links', stats.links],
    ['Images', stats.images],
  ];

  return (
    <div
      className="flex h-full flex-col gap-5 overflow-y-auto p-4 text-sm"
      data-testid="editor-sidebar"
    >
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Document statistics
        </h3>
        <div data-testid="stats-list">
          {statsRows.map(([label, value]) => (
            <div key={label} className={rowClass}>
              <span>{label}</span>
              <span
                className="font-mono tabular-nums"
                data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
              >
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Outlines
        </h3>
        {toc.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-gray-400" data-testid="toc-empty">
            No headings yet — add an <code># Heading</code> to build an outline.
          </p>
        ) : (
          <nav aria-label="Document outline" data-testid="toc-list">
            <ul className="space-y-1">
              {toc.map((h, idx) => (
                <li key={`${h.id}-${idx}`}>
                  <a
                    href={`#${h.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const el = document.getElementById(h.id);
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        el.focus({ preventScroll: true });
                      }
                    }}
                    className="block truncate rounded-md px-2 py-1.5 text-xs text-gray-700 hover:bg-gray-100 hover:text-violet-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-violet-300"
                    style={{ paddingLeft: `${0.5 + (h.depth - 1) * 0.75}rem` }}
                  >
                    {h.text || '(untitled)'}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Shortcuts
        </h3>
        <ul className="space-y-1 text-xs text-gray-600 dark:text-gray-300">
          <li className={rowClass}>
            <span>Undo / Redo</span>
            <kbd className="font-mono text-[10px]">Ctrl+Z / Ctrl+Shift+Z</kbd>
          </li>
          <li className={rowClass}>
            <span>Toggle preview</span>
            <kbd className="font-mono text-[10px]">P</kbd>
          </li>
          <li className={rowClass}>
            <span>Cycle view</span>
            <kbd className="font-mono text-[10px]">V</kbd>
          </li>
          <li className={rowClass}>
            <span>Copy HTML</span>
            <kbd className="font-mono text-[10px]">C</kbd>
          </li>
          <li className={rowClass}>
            <span>Sync scroll</span>
            <kbd className="font-mono text-[10px]">S</kbd>
          </li>
          <li className={rowClass}>
            <span>Bold / Italic / Link</span>
            <kbd className="font-mono text-[10px]">Ctrl+B / I / K</kbd>
          </li>
        </ul>
        <p className="mt-2 text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
          Everything runs locally in your browser — your text is never uploaded.
        </p>
      </div>
    </div>
  );
};
