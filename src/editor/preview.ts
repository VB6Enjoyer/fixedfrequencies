import type { Content } from '../data/types';
import { isPreviewReady, type ShowContent } from './preview-messages';

/** The page the preview frame loads, next to the editor's own page. */
export const PREVIEW_PAGE = 'preview.html';

/**
 * Shows content on the wall in `frame`, the real wall drawn by the site's own code.
 * Content sent before the frame's page is ready is held, and only the latest is shown.
 *
 * @returns a function that shows `content`.
 */
export function connectPreview(frame: HTMLIFrameElement): (content: Content) => void {
  let ready = false;
  let waiting: Content | undefined;

  const send = (content: Content) => {
    const message: ShowContent = { type: 'show-content', content };
    frame.contentWindow?.postMessage(message, window.location.origin);
  };

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== frame.contentWindow) return;
    if (!isPreviewReady(event.data)) return;
    ready = true;
    if (waiting !== undefined) send(waiting);
    waiting = undefined;
  });

  return (content) => {
    if (ready) send(content);
    else waiting = content;
  };
}
