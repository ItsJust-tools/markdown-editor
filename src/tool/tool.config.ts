import type { ToolConfig } from '@itsjust/core';

export const toolConfig: ToolConfig = {
  id: 'markdown-editor',
  name: 'Markdown Editor',
  description:
    'Write Markdown and watch styled HTML render instantly in a full-space live canvas. Sample presets, undo/redo, copy, import/export, shareable URLs and real keyboard shortcuts — 100% client-side.',
  version: '1.0.0',
  exportFormats: ['json'],
  features: {
    export: true,
    autoSave: true,
    undoRedo: true,
    sidebar: true,
    statusBar: true,
    darkMode: true,
  },
  theme: {
    accent: '#8b5cf6',
    accentHover: '#7c3aed',
    accentSubtle: 'rgba(139, 92, 246, 0.12)',
    brand: 'Markdown Editor',
    icon: '✍️',
  },
  shortcuts: [
    {
      title: 'Markdown Editor',
      shortcuts: [
        { keys: 'P', label: 'Toggle live preview' },
        { keys: 'V', label: 'Cycle view (split / editor / preview)' },
        { keys: 'C', label: 'Copy rendered HTML' },
        { keys: 'S', label: 'Toggle sync scroll' },
        { keys: 'Ctrl+B', label: 'Bold selection', description: 'works inside the editor' },
        { keys: 'Ctrl+I', label: 'Italic selection', description: 'works inside the editor' },
        { keys: 'Ctrl+K', label: 'Insert link', description: 'works inside the editor' },
      ],
    },
  ],
};

export default toolConfig;
