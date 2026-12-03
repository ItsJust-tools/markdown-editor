import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';
import ToolClient from '@/app/tool-client';
import ToolClientWrapper from '@/app/tool-client-wrapper';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';

const toolState = {
  markdown: '# Hello\n\nWorld',
  view: 'split',
  syncScroll: true,
  preset: '',
};

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/dynamic', () => ({
  default: () => () => <div data-testid="dynamic-tool-client">dynamic-tool-client</div>,
}));

const mockSetData = vi.fn();
const mockToast = vi.fn();
const mockHandleExport = vi.fn();
const mockImport = vi.fn();

vi.mock('@itsjust/core', () => ({
  ToolShell: ({ toolbar, sidebar, canvas, statusBar }: Record<string, unknown>) => (
    <div>
      <div>{toolbar as ReactNode}</div>
      <div>{sidebar as ReactNode}</div>
      <div>{canvas as ReactNode}</div>
      <div>{statusBar as ReactNode}</div>
    </div>
  ),
  ImportExport: ({ onShare }: { onShare?: () => void }) => (
    <button type="button" onClick={onShare}>
      trigger-share
    </button>
  ),
  useTool: () => ({
    state: {
      data: toolState,
      setData: mockSetData,
      isDirty: false,
      lastSaved: 'just now',
      canUndo: true,
      canRedo: false,
      undo: vi.fn(),
      redo: vi.fn(),
    },
    toast: mockToast,
    supportedFormats: ['json'],
    handleExport: mockHandleExport,
    importFromFile: mockImport,
    isImporting: false,
  }),
}));

vi.mock('@/tool', () => ({
  toolConfig: {
    id: 'markdown-editor',
    name: 'Markdown Editor',
    version: '1.0.0',
    features: { sidebar: true },
    theme: { brand: 'Markdown Editor' },
  },
  templateBaseVersion: '1.4.0',
  Canvas: ({ state }: { state: Record<string, unknown> }) => (
    <div>canvas:{String(state.markdown)}</div>
  ),
  Toolbar: () => <div>toolbar</div>,
  Sidebar: () => <div>sidebar</div>,
  markdownEditorTool: {
    serialize: (s: unknown) => JSON.stringify(s),
    deserialize: () => ({ success: true, data: toolState }),
  },
  convertMarkdown: (markdown: string) => ({
    html: `<p>${markdown}</p>`,
    toc: [{ depth: 1, id: 'hello', text: 'Hello' }],
    stats: {
      characters: markdown.length,
      words: 2,
      lines: 2,
      headings: 1,
      codeBlocks: 0,
      lists: 0,
      tables: 0,
      blockquotes: 0,
      images: 0,
      links: 0,
    },
  }),
}));

vi.mock('@/tool/types', () => ({
  EMPTY_STATE: { markdown: '', view: 'split', syncScroll: true, preset: '' },
  stateFromPreset: (id: string) => ({
    markdown: `preset:${id}`,
    view: 'split',
    syncScroll: true,
    preset: id,
  }),
  VIEW_MODES: ['split', 'editor', 'preview'],
}));

describe('app client and shortcuts', () => {
  beforeEach(() => {
    mockSetData.mockReset();
    mockToast.mockReset();
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    Object.defineProperty(navigator, 'share', {
      writable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    window.history.replaceState(null, '', 'http://localhost:3000/');
  });

  it('renders dynamic tool client wrapper', () => {
    render(<ToolClientWrapper />);
    expect(screen.getByTestId('dynamic-tool-client')).toBeInTheDocument();
  });

  it('renders the tool shell with toolbar, sidebar and canvas', () => {
    render(<ToolClient />);
    expect(screen.getByText('toolbar')).toBeInTheDocument();
    expect(screen.getByText('sidebar')).toBeInTheDocument();
    expect(screen.getByText(/canvas:/)).toBeInTheDocument();
  });

  it('shows word/heading/table counts in the status bar', () => {
    render(<ToolClient />);
    expect(screen.getByText(/2 words · 1 headings · 0 tables/)).toBeInTheDocument();
  });

  it('handles share flow in tool client', async () => {
    render(<ToolClient />);
    fireEvent.click(screen.getByText('trigger-share'));
    await vi.waitFor(() => expect(mockToast).toHaveBeenCalled());
  });

  it('hydrates state from a shared URL', () => {
    const encoded = compressToEncodedURIComponent(JSON.stringify(toolState));
    window.history.replaceState(null, '', `http://localhost:3000/?state=${encoded}`);
    render(<ToolClient />);
    expect(mockSetData).toHaveBeenCalledWith(toolState);
    expect(mockToast).toHaveBeenCalledWith('Loaded document from shared URL', 'success');
  });

  it('surfaces an error for corrupt shared URLs', () => {
    window.history.replaceState(null, '', 'http://localhost:3000/?state=not-valid@@@');
    render(<ToolClient />);
    expect(mockToast).toHaveBeenCalledWith('Invalid shared URL', 'error');
  });

  it('toggles preview with the P shortcut', () => {
    render(<ToolClient />);
    fireEvent.keyDown(window, { key: 'P' });
    expect(mockSetData).toHaveBeenCalledWith(expect.any(Function));
    const updater = mockSetData.mock.calls.at(-1)?.[0] as (
      prev: typeof toolState
    ) => typeof toolState;
    expect(updater(toolState).view).toBe('editor');
  });

  it('cycles view with the V shortcut', () => {
    render(<ToolClient />);
    fireEvent.keyDown(window, { key: 'v' });
    const updater = mockSetData.mock.calls.at(-1)?.[0] as (
      prev: typeof toolState
    ) => typeof toolState;
    expect(updater(toolState).view).toBe('editor');
    fireEvent.keyDown(window, { key: 'v' });
    const second = mockSetData.mock.calls.at(-1)?.[0] as (
      prev: typeof toolState
    ) => typeof toolState;
    expect(second({ ...toolState, view: 'editor' }).view).toBe('preview');
  });

  it('toggles sync scroll with the S shortcut', () => {
    render(<ToolClient />);
    fireEvent.keyDown(window, { key: 'S' });
    const updater = mockSetData.mock.calls.at(-1)?.[0] as (
      prev: typeof toolState
    ) => typeof toolState;
    expect(updater(toolState).syncScroll).toBe(false);
  });

  it('copies HTML with the C shortcut', async () => {
    render(<ToolClient />);
    fireEvent.keyDown(window, { key: 'C' });
    await vi.waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('<p># Hello\n\nWorld</p>')
    );
  });

  it('ignores single-letter shortcuts while typing in a textarea', () => {
    render(<ToolClient />);
    const textarea = document.createElement('textarea');
    document.body.appendChild(textarea);
    fireEvent.keyDown(textarea, { key: 'P' });
    expect(mockSetData).not.toHaveBeenCalled();
    textarea.remove();
  });
});

describe('URL state serialization round-trip (lz-string)', () => {
  it('compresses and restores arbitrary document state', () => {
    const original = {
      markdown: '# Big document\n\n' + 'lorem ipsum '.repeat(500),
      view: 'preview',
      syncScroll: false,
      preset: 'features',
    };
    const encoded = compressToEncodedURIComponent(JSON.stringify(original));
    expect(encoded).not.toMatch(/[^A-Za-z0-9+\-/]/);
    const restored = JSON.parse(decompressFromEncodedURIComponent(encoded) ?? '{}');
    expect(restored).toEqual(original);
  });

  it('returns null when decoding garbage', () => {
    const decoded = decompressFromEncodedURIComponent('this-is-not-lz-string@@@');
    expect(decoded === null || decoded === undefined || decoded === '').toBe(true);
  });
});
