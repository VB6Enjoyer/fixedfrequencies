import { LAID_OUT_CLASS } from '../theme/marginalia/wall-layout';
import { renderMarginalia } from '../theme/marginalia/wall';
import { isShowContent, type PreviewReady } from './preview-messages';
import './preview-page.css';

/**
 * The preview inside the editor: the real wall, redrawn with whatever content the editor
 * sends. Only messages from the editor page that holds it (same site) are read.
 */
const APP_ROOT_ID = 'app';

const root = document.getElementById(APP_ROOT_ID);
if (!root) throw new Error(`Missing #${APP_ROOT_ID} element in preview.html`);

let stopWall: (() => void) | undefined;

window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  if (!isShowContent(event.data)) return;
  stopWall?.();
  stopWall = redrawKeepingScroll(root, () => renderMarginalia(root, event.data.content));
});

window.parent.postMessage({ type: 'preview-ready' } satisfies PreviewReady, window.location.origin);

/**
 * Redraws the wall without jumping back to the top. The new wall has no height until it's
 * laid out, so the page keeps the old height until then.
 */
function redrawKeepingScroll(page: HTMLElement, draw: () => () => void): () => void {
  const scrollY = window.scrollY;
  page.style.minHeight = `${document.documentElement.scrollHeight}px`;
  const stop = draw();
  window.scrollTo(0, scrollY);

  const wall = page.querySelector('.wall');
  if (wall === null) {
    page.style.minHeight = '';
    return stop;
  }
  const release = new MutationObserver(() => {
    if (!wall.classList.contains(LAID_OUT_CLASS)) return;
    release.disconnect();
    page.style.minHeight = '';
  });
  release.observe(wall, { attributes: true, attributeFilter: ['class'] });
  return () => {
    release.disconnect();
    stop();
  };
}
