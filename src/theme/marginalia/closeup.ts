import { CLOSEUP_ATTRIBUTE, MISSING_IMAGE_CLASS } from './decorations';
import { PLACED_CLASS, UNPLACED_CLASS } from './placement';
/** Class on a decoration while its close-up is showing, so the wall shows a gap. */
export const PICKED_UP_CLASS = 'is-picked-up';

/** Share of the window the close-up may fill. */
const MAX_WINDOW_SHARE = { width: 0.9, height: 0.85 } as const;
const PICK_UP_MS = 480;
const PUT_BACK_MS = 360;
const FADE_MS = 200;

/**
 * Lets covers, photos and stickers on the wall be picked up for a closer look: clicking
 * one (or pressing Enter or Space on it) lifts it off the wall, turns it straight and
 * brings it to the middle of the window, as large as fits, but no larger than its picture
 * is. Clicking anywhere, Escape or the close button puts it back where it was.
 *
 * @returns a function that removes the listeners and puts back anything picked up.
 */
export function enableCloseUps(wall: HTMLElement): () => void {
  let closeUp: { close: () => Promise<void> } | undefined;

  const pickUp = (decoration: HTMLElement): void => {
    if (closeUp || decoration.classList.contains(MISSING_IMAGE_CLASS)) return;
    const opened = openCloseUp(decoration, () => {
      closeUp = undefined;
    });
    closeUp = opened;
  };

  const decorationFrom = (event: Event): HTMLElement | null => {
    const target = event.target instanceof Element ? event.target : null;
    const decoration = target?.closest<HTMLElement>(`[${CLOSEUP_ATTRIBUTE}]`) ?? null;
    return decoration && wall.contains(decoration) ? decoration : null;
  };
  const handleClick = (event: MouseEvent): void => {
    const decoration = decorationFrom(event);
    if (decoration) pickUp(decoration);
  };
  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const decoration = decorationFrom(event);
    if (!decoration) return;
    event.preventDefault();
    pickUp(decoration);
  };

  wall.addEventListener('click', handleClick);
  wall.addEventListener('keydown', handleKeydown);
  return () => {
    wall.removeEventListener('click', handleClick);
    wall.removeEventListener('keydown', handleKeydown);
    void closeUp?.close();
  };
}

function openCloseUp(
  decoration: HTMLElement,
  onClosed: () => void,
): { close: () => Promise<void> } {
  const dialog = document.createElement('dialog');
  dialog.className = 'closeup';
  dialog.setAttribute('aria-label', closeUpName(decoration));

  const item = document.createElement('div');
  item.className = 'closeup__item';
  const copy = copyForCloseUp(decoration);
  item.append(copy);
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'closeup__close';
  closeButton.textContent = 'Put it back';
  dialog.append(item, closeButton);

  document.body.append(dialog);
  const zoom = closeUpZoom(decoration);
  item.style.setProperty('zoom', String(zoom));
  dialog.showModal();
  decoration.classList.add(PICKED_UP_CLASS);

  const reducedMotion = prefersReducedMotion();
  const fromWall = wallKeyframe(decoration, copy, zoom);
  const fade = (direction: 'in' | 'out', duration: number) =>
    dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration,
      direction: direction === 'in' ? 'normal' : 'reverse',
      easing: 'ease',
      fill: 'both',
    });
  if (reducedMotion) {
    fade('in', FADE_MS);
  } else {
    dialog.animate([{ backgroundColor: 'rgb(0 0 0 / 0)' }, {}], {
      duration: PICK_UP_MS,
      easing: 'ease',
    });
    copy.animate(
      [
        fromWall,
        { transform: 'translate(0, -1%) scale(1.03) rotate(-1deg)', offset: 0.7 },
        { transform: 'none' },
      ],
      { duration: PICK_UP_MS, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
    );
  }

  let closing: Promise<void> | undefined;
  const close = (): Promise<void> => {
    closing ??= (async () => {
      const animations = reducedMotion
        ? [fade('out', FADE_MS)]
        : [
            copy.animate([{ transform: 'none' }, wallKeyframe(decoration, copy, zoom)], {
              duration: PUT_BACK_MS,
              easing: 'cubic-bezier(0.5, 0, 0.7, 0.4)',
              fill: 'forwards',
            }),
            dialog.animate([{}, { backgroundColor: 'rgb(0 0 0 / 0)' }], {
              duration: PUT_BACK_MS,
              fill: 'forwards',
            }),
          ];
      await Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)));
      decoration.classList.remove(PICKED_UP_CLASS);
      dialog.close();
      dialog.remove();
      onClosed();
      if (decoration.tabIndex >= 0) decoration.focus({ preventScroll: true });
    })();
    return closing;
  };

  dialog.addEventListener('click', () => void close());
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    void close();
  });
  closeButton.focus();
  return { close };
}

/** A copy of the decoration to hold up: straight, without its tape or wall position. */
function copyForCloseUp(decoration: HTMLElement): HTMLElement {
  const copy = decoration.cloneNode(true) as HTMLElement;
  copy.classList.remove(PLACED_CLASS, UNPLACED_CLASS, PICKED_UP_CLASS);
  copy.classList.add('closeup__copy');
  for (const attribute of [CLOSEUP_ATTRIBUTE, 'role', 'tabindex', 'aria-label', 'id']) {
    copy.removeAttribute(attribute);
  }
  copy.setAttribute('aria-hidden', 'true');
  copy.style.removeProperty('translate');
  copy.style.removeProperty('top');
  copy.style.removeProperty('left');
  showCloseUpSize(copy);
  return copy;
}

// The wall loads a smaller file where there is one: fetch the larger one now. The copy
// keeps showing the smaller picture until the larger one has arrived.
function showCloseUpSize(copy: HTMLElement): void {
  const image = copy.querySelector('img');
  const closeUpSrc = image?.dataset['closeUpSrc'];
  if (!image || !closeUpSrc) return;
  image.loading = 'eager';
  image.src = closeUpSrc;
}

/**
 * How many times larger than on the wall to show the decoration: as large as fits in the
 * window, but no larger than its picture's own size, and never smaller than on the wall.
 */
export function closeUpZoom(decoration: HTMLElement): number {
  const fit = Math.min(
    (window.innerWidth * MAX_WINDOW_SHARE.width) / decoration.offsetWidth,
    (window.innerHeight * MAX_WINDOW_SHARE.height) / decoration.offsetHeight,
  );
  const image = decoration.querySelector('img');
  const natural = image ? pictureLimit(image) : Infinity;
  return Math.max(1, Math.min(fit, natural));
}

// Drawings (SVG) stay sharp at any size; a photo shouldn't be blown up past its pixels.
// A picture with a larger file for close-ups isn't held back by the smaller one on the wall.
function pictureLimit(image: HTMLImageElement): number {
  const isDrawing = /\.svg(?:[?#]|$)/i.test(image.currentSrc || image.src);
  const hasCloseUpSize = image.dataset['closeUpSrc'] !== undefined;
  if (isDrawing || hasCloseUpSize || image.naturalWidth === 0 || image.offsetWidth === 0) {
    return Infinity;
  }
  return image.naturalWidth / image.offsetWidth;
}

/** The transform that puts the close-up copy exactly over the decoration on the wall. */
function wallKeyframe(decoration: HTMLElement, copy: HTMLElement, zoom: number): Keyframe {
  const onWall = decoration.getBoundingClientRect();
  const held = copy.getBoundingClientRect();
  // The copy is zoomed, so its transform works in its own unzoomed pixels.
  const dx = (onWall.left + onWall.width / 2 - (held.left + held.width / 2)) / zoom;
  const dy = (onWall.top + onWall.height / 2 - (held.top + held.height / 2)) / zoom;
  const tilt = decoration.style.getPropertyValue('--tilt') || '0deg';
  return { transform: `translate(${dx}px, ${dy}px) scale(${1 / zoom}) rotate(${tilt})` };
}

function closeUpName(decoration: HTMLElement): string {
  const label = decoration.getAttribute('aria-label') ?? '';
  return label.replace(/^Look closer at /, 'A closer look at ') || 'A closer look';
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
