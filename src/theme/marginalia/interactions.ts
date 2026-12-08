import { detailsId } from './scrap';

export const FLIPPED_CLASS = 'is-flipped';
/** Marks a scrap that has been turned at least once, so its tape re-sticks on each turn. */
export const TURNED_CLASS = 'has-turned';

/** Lyric IDs are lowercase letters, digits and hyphens (see createLyricId). */
const LYRIC_ID_PATTERN = /^[a-z0-9-]+$/;

/**
 * Reads a lyric ID from a URL fragment like `#la-tarde-1kdhylm`.
 *
 * @returns the ID, or `undefined` if the fragment is empty or can't be a lyric ID.
 */
export function parseLyricHash(hash: string): string | undefined {
  const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
  let decoded: string;
  try {
    decoded = decodeURIComponent(fragment);
  } catch {
    return undefined;
  }
  return LYRIC_ID_PATTERN.test(decoded) ? decoded : undefined;
}

/**
 * Turns a scrap over (or back), keeping the button state and the back's `inert` flag
 * in step so the details' links are only reachable while they're showing. The stylesheet
 * lifts the tape off while it turns and sticks it back on afterwards.
 */
export function setFlipped(scrap: HTMLElement, flipped: boolean): void {
  if (scrap.classList.contains(FLIPPED_CLASS) !== flipped) scrap.classList.add(TURNED_CLASS);
  scrap.classList.toggle(FLIPPED_CLASS, flipped);
  scrap.querySelector('.scrap__flip')?.setAttribute('aria-expanded', String(flipped));
  const back = scrap.querySelector<HTMLElement>(`[id="${detailsId(scrap.id)}"]`);
  if (back) back.inert = !flipped;
}

/**
 * Makes the wall's scraps interactive:
 * - clicking a scrap (or its button, with Enter or Space) flips it; only one is flipped
 *   at a time, and clicking the desk or pressing Escape turns it back;
 * - the URL fragment follows the flipped scrap, so the address can be shared, and
 *   opening such an address (once the wall is laid out) scrolls to and flips that scrap.
 *
 * @param wallReady resolves once scraps have their final positions.
 * @returns a function that removes every listener.
 */
export function enableInteractions(wall: HTMLElement, wallReady: Promise<void>): () => void {
  let flipped: HTMLElement | undefined;

  const flip = (scrap: HTMLElement | undefined): void => {
    if (flipped && flipped !== scrap) setFlipped(flipped, false);
    flipped = scrap;
    if (scrap) setFlipped(scrap, true);
    updateUrl(scrap?.id);
  };

  const handleClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    const scrap = target?.closest<HTMLElement>('.scrap');
    if (!scrap || !wall.contains(scrap) || !isFlippable(scrap)) {
      if (flipped) flip(undefined);
      return;
    }
    if (target?.closest('a') || isSelectingTextIn(scrap)) return;
    flip(scrap === flipped ? undefined : scrap);
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !flipped) return;
    const button = flipped.querySelector<HTMLElement>('.scrap__flip');
    flip(undefined);
    button?.focus({ preventScroll: true });
  };

  const openFromHash = (): void => {
    const id = parseLyricHash(window.location.hash);
    const scrap = id ? wall.querySelector<HTMLElement>(`.scrap[id="${id}"]`) : null;
    if (!scrap || !isFlippable(scrap)) return;
    flip(scrap);
    scrap.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    scrap.querySelector<HTMLElement>('.scrap__flip')?.focus({ preventScroll: true });
  };

  document.addEventListener('click', handleClick);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', openFromHash);
  let active = true;
  void wallReady.then(() => {
    if (active) openFromHash();
  });

  return () => {
    active = false;
    document.removeEventListener('click', handleClick);
    document.removeEventListener('keydown', handleKeydown);
    window.removeEventListener('hashchange', openFromHash);
  };
}

// replaceState, not pushState: flipping scraps shouldn't fill the Back button's history,
// and it doesn't fire hashchange, so it can't loop back into openFromHash.
function updateUrl(lyricId: string | undefined): void {
  const { pathname, search } = window.location;
  const hash = lyricId ? `#${lyricId}` : '';
  if (window.location.hash === hash) return;
  history.replaceState(history.state, '', `${pathname}${search}${hash}`);
}

// Lyric scraps have a back to turn to; notes like the about card don't.
function isFlippable(scrap: HTMLElement): boolean {
  return scrap.querySelector('.scrap__flip') !== null;
}

// Lets people select and copy lyric text without the scrap flipping under them.
function isSelectingTextIn(scrap: HTMLElement): boolean {
  const selection = window.getSelection();
  return Boolean(selection && !selection.isCollapsed && scrap.contains(selection.anchorNode));
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
