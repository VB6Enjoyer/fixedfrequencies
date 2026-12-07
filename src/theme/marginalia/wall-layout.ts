import { computeLayout, type LayoutDecoration, type LayoutItem, type WallLayout } from './layout';

/** Class added once scraps are in place, so the wall never flashes in an unarranged state. */
export const LAID_OUT_CLASS = 'is-laid-out';

/** Longest we wait for fonts before showing the wall anyway (a relayout follows when they land). */
export const FONT_WAIT_LIMIT_MS = 1500;

export interface WallScrap {
  element: HTMLElement;
  /** Rotation in degrees, as applied by the stylesheet. */
  tilt: number;
}

/** A cover, sticker or stain on the wall, and where it goes. Its size comes from the page. */
export interface WallDecoration extends Omit<LayoutDecoration, 'width' | 'height'> {
  element: HTMLElement;
}

/** Reads a decoration's size from the page. Decorations have fixed CSS sizes, so images
 * don't need to have loaded (they're lazy) for the layout to be right. */
export function measureDecoration({ element, ...decoration }: WallDecoration): LayoutDecoration {
  return { ...decoration, width: element.offsetWidth, height: element.offsetHeight };
}

/** Reads a scrap's size and text box from the page. Offsets ignore CSS transforms. */
export function measureScrap({ element, tilt }: WallScrap): LayoutItem {
  const text = element.querySelector<HTMLElement>('.scrap__text');
  const offset = text ? offsetWithin(text, element) : { left: 0, top: 0 };
  const padding = text ? getComputedStyle(text) : undefined;
  const paddingLeft = parseFloat(padding?.paddingLeft ?? '0') || 0;
  const paddingRight = parseFloat(padding?.paddingRight ?? '0') || 0;
  const paddingTop = parseFloat(padding?.paddingTop ?? '0') || 0;
  const paddingBottom = parseFloat(padding?.paddingBottom ?? '0') || 0;
  return {
    id: element.id,
    width: element.offsetWidth,
    height: element.offsetHeight,
    text: {
      x: offset.left + paddingLeft,
      y: offset.top + paddingTop,
      width: Math.max(0, (text?.clientWidth ?? 0) - paddingLeft - paddingRight),
      height: Math.max(0, (text?.clientHeight ?? 0) - paddingTop - paddingBottom),
    },
    tilt,
  };
}

/** Position of `element` relative to `ancestor`, summed through nested positioned boxes. */
function offsetWithin(element: HTMLElement, ancestor: HTMLElement): { left: number; top: number } {
  let left = 0;
  let top = 0;
  let current: HTMLElement | null = element;
  while (current && current !== ancestor) {
    left += current.offsetLeft;
    top += current.offsetTop;
    const parent: Element | null = current.offsetParent;
    current = parent instanceof HTMLElement && ancestor.contains(parent) ? parent : null;
  }
  return { left, top };
}

/** Moves each scrap and decoration to its place and sizes the wall to fit them all. */
export function applyLayout(
  wall: HTMLElement,
  scraps: readonly WallScrap[],
  layout: WallLayout,
  decorations: readonly WallDecoration[] = [],
): void {
  const elementsById = new Map([
    ...scraps.map(({ element }) => [element.id, element] as const),
    ...decorations.map(({ id, element }) => [id, element] as const),
  ]);
  for (const { id, x, y } of layout.placements) {
    const element = elementsById.get(id);
    if (element) {
      element.style.left = `${x.toFixed(1)}px`;
      element.style.top = `${y.toFixed(1)}px`;
    }
  }
  wall.style.height = `${Math.ceil(layout.height)}px`;
}

/**
 * Lays the wall (scraps and their decorations) out now and keeps it laid out: again once web fonts have loaded (they
 * change scrap sizes) and whenever the wall's width changes. Height-only changes, like a
 * phone's address bar appearing, are ignored so scraps don't jump around needlessly.
 *
 * @returns `ready`, which resolves once the wall is laid out with its fonts and shown, and
 *   `stop`, which stops watching.
 */
export function keepWallLaidOut(
  wall: HTMLElement,
  scraps: readonly WallScrap[],
  decorations: readonly WallDecoration[] = [],
): { ready: Promise<void>; stop: () => void } {
  let laidOutWidth = -1;
  let pendingFrame = 0;

  const layOut = (): void => {
    pendingFrame = 0;
    laidOutWidth = wall.clientWidth;
    const layout = computeLayout(
      scraps.map(measureScrap),
      laidOutWidth,
      decorations.map(measureDecoration),
    );
    applyLayout(wall, scraps, layout, decorations);
  };
  const scheduleLayout = (): void => {
    if (pendingFrame === 0) {
      pendingFrame = requestAnimationFrame(layOut);
    }
  };

  layOut();

  const resizeObserver =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => {
          if (wall.clientWidth !== laidOutWidth) scheduleLayout();
        });
  resizeObserver?.observe(wall);

  // While the wall is hidden, the layout when it's shown covers every font loaded so far;
  // a full pass per font would only make the page slower to appear.
  let shown = false;
  const layOutForNewFont = (): void => {
    if (shown) scheduleLayout();
  };
  const fonts = typeof document.fonts === 'undefined' ? undefined : document.fonts;
  fonts?.addEventListener('loadingdone', layOutForNewFont);

  const ready = waitForFonts(fonts).then(() => {
    layOut();
    shown = true;
    wall.classList.add(LAID_OUT_CLASS);
  });

  const stop = (): void => {
    resizeObserver?.disconnect();
    fonts?.removeEventListener('loadingdone', layOutForNewFont);
    if (pendingFrame !== 0) cancelAnimationFrame(pendingFrame);
  };
  return { ready, stop };
}

// The first layOut() measured the scraps, which makes the browser start loading the
// fonts they use, so fonts.ready now covers them.
function waitForFonts(fonts: FontFaceSet | undefined): Promise<void> {
  if (!fonts) return Promise.resolve();
  const limit = new Promise<void>((resolve) => setTimeout(resolve, FONT_WAIT_LIMIT_MS));
  return Promise.race([fonts.ready.then(() => undefined), limit]);
}
