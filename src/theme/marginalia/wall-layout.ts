import { computeLayout, type LayoutItem, type WallLayout } from './layout';

/** Class added once scraps are in place, so the wall never flashes in an unarranged state. */
export const LAID_OUT_CLASS = 'is-laid-out';

/** Longest we wait for fonts before showing the wall anyway (a relayout follows when they land). */
export const FONT_WAIT_LIMIT_MS = 1500;

export interface WallScrap {
  element: HTMLElement;
  /** Rotation in degrees, as applied by the stylesheet. */
  tilt: number;
}

/** Reads a scrap's size and text box from the page. Offsets ignore CSS transforms. */
export function measureScrap({ element, tilt }: WallScrap): LayoutItem {
  const text = element.querySelector<HTMLElement>('.scrap__text');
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
      x: (text?.offsetLeft ?? 0) + paddingLeft,
      y: (text?.offsetTop ?? 0) + paddingTop,
      width: Math.max(0, (text?.clientWidth ?? 0) - paddingLeft - paddingRight),
      height: Math.max(0, (text?.clientHeight ?? 0) - paddingTop - paddingBottom),
    },
    tilt,
  };
}

/** Moves each scrap to its place and sizes the wall to fit them all. */
export function applyLayout(
  wall: HTMLElement,
  scraps: readonly WallScrap[],
  layout: WallLayout,
): void {
  const elementsById = new Map(scraps.map(({ element }) => [element.id, element]));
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
 * Lays the wall out now and keeps it laid out: again once web fonts have loaded (they
 * change scrap sizes) and whenever the wall's width changes. Height-only changes, like a
 * phone's address bar appearing, are ignored so scraps don't jump around needlessly.
 *
 * @returns a function that stops watching.
 */
export function keepWallLaidOut(wall: HTMLElement, scraps: readonly WallScrap[]): () => void {
  let laidOutWidth = -1;
  let pendingFrame = 0;

  const layOut = (): void => {
    pendingFrame = 0;
    laidOutWidth = wall.clientWidth;
    applyLayout(wall, scraps, computeLayout(scraps.map(measureScrap), laidOutWidth));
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

  const fonts = typeof document.fonts === 'undefined' ? undefined : document.fonts;
  fonts?.addEventListener('loadingdone', scheduleLayout);

  void waitForFonts(fonts).then(() => {
    layOut();
    wall.classList.add(LAID_OUT_CLASS);
  });

  return () => {
    resizeObserver?.disconnect();
    fonts?.removeEventListener('loadingdone', scheduleLayout);
    if (pendingFrame !== 0) cancelAnimationFrame(pendingFrame);
  };
}

// The first layOut() measured the scraps, which makes the browser start loading the
// fonts they use, so fonts.ready now covers them.
function waitForFonts(fonts: FontFaceSet | undefined): Promise<void> {
  if (!fonts) return Promise.resolve();
  const limit = new Promise<void>((resolve) => setTimeout(resolve, FONT_WAIT_LIMIT_MS));
  return Promise.race([fonts.ready.then(() => undefined), limit]);
}
