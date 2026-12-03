'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { ToolShell, useTool, ImportExport, type ToolbarActions } from '@itsjust/core';
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import {
  toolConfig,
  templateBaseVersion,
  Canvas,
  Toolbar,
  Sidebar,
  markdownEditorTool,
  convertMarkdown,
} from '@/tool';
import { EMPTY_STATE, stateFromPreset, type ToolState, type ViewMode } from '@/tool/types';

type ShortcutKey = 'p' | 'v' | 'c' | 's';

/** Map a keyboard event to a shortcut key, or null when it should be ignored. */
function shortcutKey(
  event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>
): ShortcutKey | null {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  switch (event.key.toLowerCase()) {
    case 'p':
      return 'p';
    case 'v':
      return 'v';
    case 'c':
      return 'c';
    case 's':
      return 's';
    default:
      return null;
  }
}

/** Wrap the selection in the editor with a pair of Markdown markers. */
function wrapSelection(
  textarea: HTMLTextAreaElement,
  marker: string,
  placeholder: string
): { value: string; start: number; end: number } {
  const { value, selectionStart, selectionEnd } = textarea;
  const start = selectionStart ?? 0;
  const end = selectionEnd ?? 0;
  const selected = value.slice(start, end) || placeholder;
  const next = value.slice(0, start) + marker + selected + marker + value.slice(end);
  const selStart = start + marker.length;
  const selEnd = selStart + selected.length;
  return { value: next, start: selStart, end: selEnd };
}

/** Insert a Markdown link around the selection in the editor. */
function insertLink(textarea: HTMLTextAreaElement): { value: string; start: number; end: number } {
  const { value, selectionStart, selectionEnd } = textarea;
  const start = selectionStart ?? 0;
  const end = selectionEnd ?? 0;
  const selected = value.slice(start, end) || 'link text';
  const next = value.slice(0, start) + `[${selected}](https://)` + value.slice(end);
  const urlStart = start + selected.length + 3;
  return { value: next, start: urlStart, end: urlStart + 8 };
}

/** Turn the current line (or selection's first line) into a heading. */
function promoteHeading(textarea: HTMLTextAreaElement): {
  value: string;
  start: number;
  end: number;
} {
  const { value, selectionStart } = textarea;
  const start = selectionStart ?? 0;
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = value.indexOf('\n', lineStart);
  const end = lineEnd === -1 ? value.length : lineEnd;
  const line = value.slice(lineStart, end);
  const stripped = line.replace(/^#{1,6}\s+/, '');
  const hash = line.startsWith('#') ? '## ' : '# ';
  const next = value.slice(0, lineStart) + hash + stripped + value.slice(end);
  const pos = lineStart + hash.length;
  return { value: next, start: pos, end: pos };
}

export default function ToolClient() {
  const ToolShellCompat = ToolShell as unknown as ComponentType<Record<string, unknown>> & {
    Toolbar?: ComponentType<{ children?: ReactNode }>;
    Body?: ComponentType<{ children?: ReactNode }>;
    Sidebar?: ComponentType<{ children?: ReactNode }>;
    Canvas?: ComponentType<{ children?: ReactNode }>;
    StatusBar?: ComponentType<{ children?: ReactNode }>;
  };
  const canvasRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const tool = useTool<ToolState>(markdownEditorTool, canvasRef);
  const setToolData = tool.state.setData;
  const showToast = tool.toast;
  const [isSharing, setIsSharing] = useState(false);
  const hasLoadedSharedState = useRef(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth > 768 && toolConfig.features.sidebar
  );

  const title = toolConfig.name;
  const state = tool.state.data;
  const { canUndo, canRedo, undo, redo } = tool.state;

  // Debounced conversion keeps the preview responsive on large documents.
  const result = useMemo(() => convertMarkdown(state.markdown), [state.markdown]);

  const setMarkdown = useCallback(
    (markdown: string) => setToolData((prev) => ({ ...prev, markdown, preset: '' })),
    [setToolData]
  );

  // ── Actions ──────────────────────────────────────────────────────────────
  const doCopyHtml = useCallback(async () => {
    if (!state.markdown.trim()) {
      showToast('Nothing to copy — add some Markdown first', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(result.html);
      showToast('HTML copied to clipboard', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to copy HTML';
      showToast(message, 'error');
    }
  }, [showToast, state.markdown, result.html]);

  const doReset = useCallback(() => {
    setToolData((prev) => ({
      ...EMPTY_STATE,
      view: prev.view,
      syncScroll: prev.syncScroll,
    }));
  }, [setToolData]);

  const doPreset = useCallback(
    (id: string) => {
      if (!id) return;
      const preset = stateFromPreset(id);
      setToolData((prev) => ({
        ...preset,
        view: prev.view,
        syncScroll: prev.syncScroll,
      }));
    },
    [setToolData]
  );

  const doView = useCallback(
    (view: ViewMode) => setToolData((prev) => ({ ...prev, view })),
    [setToolData]
  );

  const doCycleView = useCallback(
    () =>
      setToolData((prev) => {
        const order: ViewMode[] = ['split', 'editor', 'preview'];
        const idx = order.indexOf(prev.view);
        const next = order[(idx + 1) % order.length] ?? 'split';
        return { ...prev, view: next };
      }),
    [setToolData]
  );

  const doToggleSync = useCallback(
    () => setToolData((prev) => ({ ...prev, syncScroll: !prev.syncScroll })),
    [setToolData]
  );

  const doTogglePreview = useCallback(
    () => setToolData((prev) => ({ ...prev, view: prev.view === 'editor' ? 'preview' : 'editor' })),
    [setToolData]
  );

  // ── Editor formatting shortcuts (fire while editing) ─────────────────────
  const applyFormat = useCallback(
    (format: 'bold' | 'italic' | 'link' | 'heading') => {
      const textarea = editorRef.current;
      if (!textarea) return;
      const { value, start, end } =
        format === 'bold'
          ? wrapSelection(textarea, '**', 'bold text')
          : format === 'italic'
            ? wrapSelection(textarea, '*', 'italic text')
            : format === 'link'
              ? insertLink(textarea)
              : promoteHeading(textarea);
      setToolData((prev) => ({ ...prev, markdown: value, preset: '' }));
      requestAnimationFrame(() => {
        textarea.focus();
        textarea.setSelectionRange(start, end);
      });
    },
    [setToolData]
  );

  // Latest values mirrored into refs so stable window listeners can react
  // without re-subscribing on every render.
  const stateRef = useRef(state);
  const actionsRef = useRef({
    doCopyHtml,
    doCycleView,
    doToggleSync,
    doTogglePreview,
    applyFormat,
    setMarkdown,
  });
  useEffect(() => {
    stateRef.current = state;
    actionsRef.current = {
      doCopyHtml,
      doCycleView,
      doToggleSync,
      doTogglePreview,
      applyFormat,
      setMarkdown,
    };
  }, [state, doCopyHtml, doCycleView, doToggleSync, doTogglePreview, applyFormat, setMarkdown]);

  // ── Real keyboard shortcut handlers (no fake hotkeys) ────────────────────
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inEditor =
        Boolean(target) &&
        (target?.tagName === 'TEXTAREA' ||
          target?.tagName === 'INPUT' ||
          target?.tagName === 'SELECT' ||
          target?.isContentEditable);

      // Formatting shortcuts work inside the editor.
      const mod = event.metaKey || event.ctrlKey;
      if (mod && !event.shiftKey && inEditor) {
        const key = event.key.toLowerCase();
        if (key === 'b' || key === 'i' || key === 'k') {
          event.preventDefault();
          actionsRef.current.applyFormat(key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'link');
          return;
        }
      }
      if (inEditor) return; // other shortcuts only outside the editor

      const key = shortcutKey(event);
      if (!key) return;
      event.preventDefault();
      switch (key) {
        case 'p':
          actionsRef.current.doTogglePreview();
          break;
        case 'v':
          actionsRef.current.doCycleView();
          break;
        case 'c':
          void actionsRef.current.doCopyHtml();
          break;
        case 's':
          actionsRef.current.doToggleSync();
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── Shared-URL hydration ──────────────────────────────────────────────────
  useEffect(() => {
    if (hasLoadedSharedState.current) return;
    hasLoadedSharedState.current = true;
    const params = new URLSearchParams(window.location.search);
    const encodedState = params.get('state');
    if (!encodedState) return;
    try {
      const serialized = decompressFromEncodedURIComponent(encodedState);
      if (!serialized) throw new Error('Invalid shared URL');
      const parsed: unknown = JSON.parse(serialized);
      const deserialized = markdownEditorTool.deserialize(parsed);
      if (!deserialized.success) throw new Error(deserialized.error);
      setToolData(deserialized.data);
      showToast('Loaded document from shared URL', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load shared URL';
      showToast(message, 'error');
    }
  }, [setToolData, showToast]);

  const handleShare = useCallback(async () => {
    setIsSharing(true);
    try {
      const serialized = markdownEditorTool.serialize(stateRef.current);
      const encodedState = compressToEncodedURIComponent(serialized);
      if (!encodedState) throw new Error('Failed to encode state for URL');
      const url = new URL(window.location.href);
      url.searchParams.set('state', encodedState);
      url.searchParams.set('tool', toolConfig.id);
      window.history.replaceState(null, '', url.toString());

      const shareUrl = url.toString();
      if (navigator.share) {
        try {
          await navigator.share({ title, url: shareUrl });
          showToast('Shared URL ready', 'success');
          return;
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') return;
        }
      }
      await navigator.clipboard.writeText(shareUrl);
      showToast('Share URL copied to clipboard', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create share URL';
      showToast(message, 'error');
    } finally {
      setIsSharing(false);
    }
  }, [showToast, title]);

  const toolbarActions = useMemo<ToolbarActions>(
    () => ({
      onUndo: canUndo ? undo : undefined,
      onRedo: canRedo ? redo : undefined,
      canUndo,
      canRedo,
      onExport: tool.handleExport,
      onReset: doReset,
      supportedFormats: tool.supportedFormats,
    }),
    [canUndo, canRedo, undo, redo, tool.handleExport, tool.supportedFormats, doReset]
  );

  const toolbarContent = (
    <>
      <Toolbar
        state={state}
        canUndo={canUndo}
        canRedo={canRedo}
        onPreset={doPreset}
        onClear={doReset}
        onUndo={undo}
        onRedo={redo}
        onView={doView}
        onCopyHtml={() => void doCopyHtml()}
        onToggleSync={doToggleSync}
      />
      <ImportExport
        formats={tool.supportedFormats}
        onExport={tool.handleExport}
        onImport={tool.importFromFile}
        isImporting={tool.isImporting}
        onShare={handleShare}
        isSharing={isSharing}
      />
    </>
  );

  const sidebarContent = <Sidebar result={result} />;

  const canvasContent = (
    <div ref={canvasRef} className="h-full min-h-0">
      <Canvas
        state={state}
        onMarkdownChange={setMarkdown}
        onCopyHtml={() => void doCopyHtml()}
        editorRef={editorRef}
      />
    </div>
  );

  const statusBarContent = (
    <>
      <span
        className={`status-slot status-slot-state ${tool.state.isDirty ? 'status-unsaved' : 'status-saved'}`}
      >
        {tool.state.isDirty ? (
          <>
            <span className="status-saving-dot" />
            Unsaved
          </>
        ) : tool.state.lastSaved ? (
          <>Saved {tool.state.lastSaved}</>
        ) : (
          'Ready'
        )}
      </span>
      <span className="status-slot">
        {result.stats.words} words · {result.stats.headings} headings · {result.stats.tables} tables
      </span>
      <span className="status-slot">
        {state.view} view · sync {state.syncScroll ? 'on' : 'off'}
      </span>
      <span className="status-slot status-slot-tool-version">Tool v{toolConfig.version}</span>
      <span className="status-slot status-slot-template-version">
        Template v{templateBaseVersion}
      </span>
    </>
  );

  const hasLegacySections = Boolean(
    ToolShellCompat.Toolbar &&
    ToolShellCompat.Body &&
    ToolShellCompat.Sidebar &&
    ToolShellCompat.Canvas &&
    ToolShellCompat.StatusBar
  );

  return (
    <ToolShellCompat
      config={toolConfig}
      actions={toolbarActions}
      sidebarOpen={sidebarOpen}
      onSidebarChange={setSidebarOpen}
      toolbar={toolbarContent}
      sidebar={sidebarContent}
      canvas={canvasContent}
      statusBar={statusBarContent}
    >
      {hasLegacySections
        ? (() => {
            const ToolbarSection = ToolShellCompat.Toolbar as ComponentType<{
              children?: ReactNode;
            }>;
            const BodySection = ToolShellCompat.Body as ComponentType<{ children?: ReactNode }>;
            const SidebarSection = ToolShellCompat.Sidebar as ComponentType<{
              children?: ReactNode;
            }>;
            const CanvasSection = ToolShellCompat.Canvas as ComponentType<{ children?: ReactNode }>;
            const StatusBarSection = ToolShellCompat.StatusBar as ComponentType<{
              children?: ReactNode;
            }>;
            return (
              <>
                <ToolbarSection>{toolbarContent}</ToolbarSection>
                <BodySection>
                  <SidebarSection>{sidebarContent}</SidebarSection>
                  <CanvasSection>{canvasContent}</CanvasSection>
                </BodySection>
                <StatusBarSection>{statusBarContent}</StatusBarSection>
              </>
            );
          })()
        : null}
    </ToolShellCompat>
  );
}
