import type { Content, Lyric, Photo, Song, Sticker } from '../../data/types';
import { COVER_STYLES } from '../../data/style-overrides';
import { imageSizes } from '../../lib/image-sizes';
import { createSeededRandom, type SeededRandom } from '../../lib/random';
import type { WallDecoration } from './wall-layout';

/** Marks a cover, photo or sticker that can be picked up for a closer look (closeup.ts). */
export const CLOSEUP_ATTRIBUTE = 'data-closeup';

/** Class added to a decoration whose image failed to load. */
export const MISSING_IMAGE_CLASS = 'is-missing';

/** Share of scraps that get a coffee ring on the desk beside them. */
export const STAIN_CHANCE = 0.3;

const COVER_TILT = 8;
const PHOTO_TILT = 8;
const STICKER_TILT = 18;
/**
 * Where along the lyrics each kind of decoration starts its even spread, as a share of the
 * gap between two: stickers sit mid-gap and photos a quarter in, so they rarely pile up by
 * the same scrap.
 */
const STICKER_SPREAD_OFFSET = 0.5;
const PHOTO_SPREAD_OFFSET = 0.25;
const STAIN_TILT = 180;
const STICKER_SIZE_REM = { min: 5.5, max: 8 } as const;
const STAIN_SIZE_REM = { min: 6.5, max: 9 } as const;
/** How far, as a share of the side, each corner of a cut-out may stray from square. */
const CUT_JITTER = 0.04;

/**
 * Creates the clutter around the scraps:
 * - each song's album cover, as an instant photo or magazine cut-out (the song's
 *   `coverStyle`, or else picked at random) by its first lyric;
 * - the stickers and photos from `content.json`, each spread evenly along the wall;
 * - coffee rings on the desk beside some scraps.
 *
 * Looks and placement are seeded from lyric IDs and sticker and photo positions, so they're
 * the same on every visit. Covers, stickers and photos are buttons that bring them up close
 * (closeup.ts), named by what they show; stains are hidden from assistive technology.
 */
export function createDecorations(content: Content): WallDecoration[] {
  const { lyrics, stickers, photos } = content;
  return [
    ...createCovers(lyrics),
    ...stickers.flatMap((sticker, index) => {
      const anchor = spreadAnchor(lyrics, index, stickers.length, STICKER_SPREAD_OFFSET);
      return anchor ? [createSticker(sticker, index, anchor)] : [];
    }),
    ...photos.flatMap((photo, index) => {
      const anchor = spreadAnchor(lyrics, index, photos.length, PHOTO_SPREAD_OFFSET);
      return anchor ? [createPhoto(photo, index, anchor)] : [];
    }),
    ...lyrics.flatMap((lyric) => createStain(lyric) ?? []),
  ];
}

function createCovers(lyrics: readonly Lyric[]): WallDecoration[] {
  const songsWithCover = new Set<Song>();
  return lyrics.flatMap((lyric) => {
    const { coverUrl } = lyric.song;
    if (!coverUrl || songsWithCover.has(lyric.song)) return [];
    songsWithCover.add(lyric.song);
    return [createCover(lyric, coverUrl)];
  });
}

function createCover(lyric: Lyric, coverUrl: string): WallDecoration {
  const random = createSeededRandom(`${lyric.id}:cover`);
  // Always drawn, so choosing a style doesn't shift the tilt and cut.
  const pickedStyle = random.pick(COVER_STYLES);
  const style = lyric.song.coverStyle ?? pickedStyle;
  const tilt = random.between(-COVER_TILT, COVER_TILT);

  const element = createDecorationElement('cover', tilt);
  element.dataset['kind'] = style;
  canBePickedUp(element, `Look closer at the cover of “${lyric.song.album ?? lyric.song.title}”`);

  if (style === 'instant-photo') {
    fillInstantPhoto(element, coverUrl, '', lyric.song.album ?? lyric.song.title);
  } else {
    element.append(createPrint(coverUrl, '', element));
    element.style.setProperty('--cut', scissorCut(random));
  }

  return { element, id: `cover-${lyric.id}`, tilt, anchorId: lyric.id, layer: 'above' };
}

function createPhoto(photo: Photo, index: number, anchor: Lyric): WallDecoration {
  const random = createSeededRandom(`photo:${index}:${photo.url}`);
  const tilt = random.between(-PHOTO_TILT, PHOTO_TILT);

  const element = createDecorationElement('photo', tilt);
  element.dataset['shape'] = photo.shape;
  canBePickedUp(element, `Look closer at ${describeImage('photo', photo.alt, photo.caption)}`);
  fillInstantPhoto(element, photo.url, photo.alt, photo.caption ?? '');

  return { element, id: `photo-${index}`, tilt, anchorId: anchor.id, layer: 'above' };
}

/** An instant photo: the print, a handwritten caption on the frame below it, and tape. */
function fillInstantPhoto(element: HTMLElement, url: string, alt: string, caption: string): void {
  const captionElement = document.createElement('span');
  captionElement.className = 'decoration__caption';
  captionElement.textContent = caption;
  const tape = document.createElement('span');
  tape.className = 'decoration__tape';
  element.append(createPrint(url, alt, element), captionElement, tape);
}

function createPrint(url: string, alt: string, decoration: HTMLElement): HTMLElement {
  const print = document.createElement('div');
  print.className = 'decoration__photo';
  print.append(createImage(url, alt, decoration));
  return print;
}

/**
 * Spreads items evenly through the lyrics, `offset` of the way into each share: e.g. with
 * an offset of 0.5, 2 stickers on 10 lyrics go by the 3rd and 8th.
 */
function spreadAnchor(
  lyrics: readonly Lyric[],
  index: number,
  count: number,
  offset: number,
): Lyric | undefined {
  return lyrics[Math.floor(((index + offset) * lyrics.length) / count)];
}

function createSticker(sticker: Sticker, index: number, anchor: Lyric): WallDecoration {
  const random = createSeededRandom(`sticker:${index}:${sticker.url}`);
  const size = random.between(STICKER_SIZE_REM.min, STICKER_SIZE_REM.max);
  const tilt = random.between(-STICKER_TILT, STICKER_TILT);

  const element = createDecorationElement('sticker', tilt);
  element.style.setProperty('--size', `${size.toFixed(2)}rem`);
  canBePickedUp(element, `Look closer at ${describeImage('sticker', sticker.alt)}`);
  element.append(createImage(sticker.url, sticker.alt, element));

  return { element, id: `sticker-${index}`, tilt, anchorId: anchor.id, layer: 'above' };
}

function createStain(lyric: Lyric): WallDecoration | undefined {
  const random = createSeededRandom(`${lyric.id}:stain`);
  if (random.next() >= STAIN_CHANCE) return undefined;
  const size = random.between(STAIN_SIZE_REM.min, STAIN_SIZE_REM.max);
  const tilt = random.between(-STAIN_TILT, STAIN_TILT);

  const element = createDecorationElement('stain', tilt);
  element.style.setProperty('--size', `${size.toFixed(2)}rem`);
  element.setAttribute('aria-hidden', 'true');

  return { element, id: `stain-${lyric.id}`, tilt, anchorId: lyric.id, layer: 'below' };
}

/** Makes a decoration a button that brings it up close (closeup.ts). */
function canBePickedUp(element: HTMLElement, label: string): void {
  element.setAttribute(CLOSEUP_ATTRIBUTE, '');
  element.setAttribute('role', 'button');
  element.tabIndex = 0;
  element.setAttribute('aria-label', label);
}

/** "the photo: A crowd", or "a photo" when it has no description or caption. */
function describeImage(kind: 'photo' | 'sticker', alt: string, caption?: string): string {
  const description = alt.trim() || caption?.trim();
  return description ? `the ${kind}: ${description}` : `a ${kind}`;
}

function createDecorationElement(
  type: 'cover' | 'photo' | 'sticker' | 'stain',
  tilt: number,
): HTMLElement {
  const element = document.createElement('div');
  element.className = `decoration decoration--${type}`;
  element.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
  return element;
}

/**
 * A lazy-loaded image, in the smaller size its host offers when there is one (the larger
 * is kept in `data-close-up-src` for closeup.ts), falling back to the link as given. If
 * that fails to load too, its decoration is marked so the stylesheet can hide it, and the console says which file or link to fix.
 * Images linked from other sites aren't told which page shows them (no referrer).
 */
function createImage(url: string, alt: string, decoration: HTMLElement): HTMLImageElement {
  const sizes = imageSizes(url);
  const image = document.createElement('img');
  if (sizes.closeUp !== sizes.wall) image.dataset['closeUpSrc'] = sizes.closeUp;
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.draggable = false;
  image.referrerPolicy = 'no-referrer';
  // Last, because the browser can start fetching as soon as src is set, with the settings it has then.
  image.src = sizes.wall;
  image.addEventListener('error', () => {
    // A host may lack the smaller size for some pictures: fall back to the link as given.
    if (image.getAttribute('src') !== url) {
      delete image.dataset['closeUpSrc'];
      image.src = url;
      return;
    }
    decoration.classList.add(MISSING_IMAGE_CLASS);
    console.warn(`Couldn't load the image ${url}. Check its path or link in content.json.`);
  });
  return image;
}

/** A slightly crooked four-sided `clip-path`, like a picture cut out with scissors. */
function scissorCut(random: SeededRandom): string {
  const jitter = () => `${(random.next() * CUT_JITTER * 100).toFixed(1)}%`;
  const far = () => `${(100 - random.next() * CUT_JITTER * 100).toFixed(1)}%`;
  return `polygon(${jitter()} ${jitter()}, ${far()} ${jitter()}, ${far()} ${far()}, ${jitter()} ${far()})`;
}
