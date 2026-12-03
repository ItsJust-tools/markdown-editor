import type { Tool, DeserializeResult } from '@itsjust/core';
import toolConfig from './tool.config';
import { DEFAULT_STATE, EMPTY_STATE, PRESETS, VIEW_MODES, type ToolState } from './types';

const VALID_PRESET_IDS = new Set(PRESETS.map((p) => p.id));
const MAX_MARKDOWN_CHARS = 1_000_000;

/** Serialize tool state into a compact JSON string for share/import. */
export function serializeState(state: ToolState): string {
  return JSON.stringify({
    markdown: state.markdown,
    view: state.view,
    syncScroll: state.syncScroll,
    preset: state.preset,
  });
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Validate and recover tool state from an arbitrary payload. */
export function deserializeState(data: unknown): DeserializeResult<ToolState> {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return {
      success: false,
      error: 'Invalid data format: expected Markdown editor state object',
    };
  }
  const v = data as Record<string, unknown>;
  const rawMarkdown = stringOr(v.markdown, EMPTY_STATE.markdown);
  const markdown =
    rawMarkdown.length > MAX_MARKDOWN_CHARS
      ? rawMarkdown.slice(0, MAX_MARKDOWN_CHARS)
      : rawMarkdown;
  const view = VIEW_MODES.includes(v.view as ToolState['view'])
    ? (v.view as ToolState['view'])
    : EMPTY_STATE.view;
  const presetRaw = stringOr(v.preset, EMPTY_STATE.preset);
  const preset = VALID_PRESET_IDS.has(presetRaw) ? presetRaw : '';
  const state: ToolState = {
    markdown,
    view,
    syncScroll: boolOr(v.syncScroll, EMPTY_STATE.syncScroll),
    preset,
  };
  return { success: true, data: state };
}

/** True when a serialized string round-trips back to the same state. */
export function roundTrips(state: ToolState): boolean {
  try {
    const restored = deserializeState(JSON.parse(serializeState(state)));
    return restored.success && JSON.stringify(restored.data) === JSON.stringify(state);
  } catch {
    return false;
  }
}

export const markdownEditorTool: Tool<ToolState> = {
  id: toolConfig.id,
  name: toolConfig.name,
  version: toolConfig.version,
  config: toolConfig,
  initialState: { ...DEFAULT_STATE },
  serialize: serializeState,
  deserialize: deserializeState,
};
