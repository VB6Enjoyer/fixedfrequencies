/** Waiting to be put on the wall: hidden until it scrolls into view. */
export const UNPLACED_CLASS = 'is-unplaced';
/** Put on the wall: the stylesheet runs the animation once. */
export const PLACED_CLASS = 'is-placed';

/** Time between items put on the wall together, so they land one after another. */
export const PLACEMENT_STAGGER_MS = 70;
/** Items arriving together beyond this many all land at the same time, so none waits long. */
const MAX_STAGGERED = 12;

/** Starts placing an item a little before it's fully in view, so it lands as it's seen. */
const ROOT_MARGIN = '0px 0px -8% 0px';

/**
 * Puts paper, covers, photos and stickers on the wall as they come into view, as if someone
 * were sticking them up in real time: each zooms down onto the wall and its tape goes on
 * last (the animation is in the stylesheet). Items that come into view together land one
 * after another, top to bottom.
 *
 * Items are hidden straight away, but only start arriving once `wallReady` resolves, so
 * none flies in from a spot it's about to leave. Nothing is hidden when reduced motion is
 * asked for, or when the browser can't tell what's in view.
 *
 * @returns a function that stops watching and shows anything not yet placed.
 */
export function placeOnScroll(items: readonly HTMLElement[], wallReady: Promise<void>): () => void {
  if (prefersReducedMotion() || typeof IntersectionObserver !== 'function') return () => {};

  for (const item of items) item.classList.add(UNPLACED_CLASS);

  const observer = new IntersectionObserver(
    (entries) => {
      const arriving = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      arriving.forEach((entry, index) => {
        observer.unobserve(entry.target);
        place(entry.target as HTMLElement, Math.min(index, MAX_STAGGERED) * PLACEMENT_STAGGER_MS);
      });
    },
    { rootMargin: ROOT_MARGIN },
  );

  let stopped = false;
  void wallReady.then(() => {
    if (stopped) return;
    for (const item of items) observer.observe(item);
  });

  return () => {
    stopped = true;
    observer.disconnect();
    for (const item of items) item.classList.remove(UNPLACED_CLASS);
  };
}

// The class stays once the animation has run: it plays once, then has no effect.
function place(item: HTMLElement, delayMs: number): void {
  item.style.setProperty('--place-delay', `${delayMs}ms`);
  item.classList.replace(UNPLACED_CLASS, PLACED_CLASS);
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
