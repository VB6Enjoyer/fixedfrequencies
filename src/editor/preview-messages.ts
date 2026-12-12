import type { Content } from '../data/types';

/** Sent by the preview page once it can show content. */
export interface PreviewReady {
  type: 'preview-ready';
}

/** Sent by the editor: show this content on the preview's wall. */
export interface ShowContent {
  type: 'show-content';
  content: Content;
}

export function isPreviewReady(data: unknown): data is PreviewReady {
  return hasType(data, 'preview-ready');
}

export function isShowContent(data: unknown): data is ShowContent {
  return hasType(data, 'show-content') && typeof (data as ShowContent).content === 'object';
}

function hasType(data: unknown, type: string): boolean {
  return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === type;
}
