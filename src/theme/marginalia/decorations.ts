import type { Content, Lyric, Song, Sticker } from '../../data/types';
import { createSeededRandom, type SeededRandom } from '../../lib/random';
import type { WallDecoration } from './wall-layout';

export const COVER_KINDS = ['instant', 'cutout'] as const;
export type CoverKind = (typeof COVER_KINDS)[number];

/** Class added to a decoration whose image failed to load. */
export const MISSING_IMAGE_CLASS = 'is-missing';

/** Share of scraps that get a coffee ring on the desk beside them. */
export const STAIN_CHANCE = 0.3;

const COVER_TILT = 8;
const STICKER_TILT = 18;
const STAIN_TILT = 180;
const STICKER_SIZE_REM = { min: 5.5, max: 8 } as const;
const STAIN_SIZE_REM = { min: 6.5, max: 9 } as const;
/** How far, as a share of the side, each corner of a cut-out may stray from square. */
const CUT_JITTER = 0.04;

/**
 * Creates the clutter around the scraps:
 * - each song's album cover, as an instant photo or magazine cut-out by its first lyric;
 * - the stickers from `content.json`, spread evenly along the wall;
 * - coffee rings on the desk beside some scraps.
 *
 * Looks and placement are seeded from lyric IDs and sticker positions, so they're the same
 * on every visit. Covers and stains are hidden from assistive technology (the scrap already
 * names its song); a sticker is too when its `alt` is empty.
 */
export function createDecorations(content: Content): WallDecoration[] {
  return [
    ...createCovers(content.lyrics),
    ...content.stickers.flatMap((sticker, index) => {
      const anchor = stickerAnchor(content.lyrics, index, content.stickers.length);
      return anchor ? [createSticker(sticker, index, anchor)] : [];
    }),
    ...content.lyrics.flatMap((lyric) => createStain(lyric) ?? []),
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
  const kind = random.pick(COVER_KINDS);
  const tilt = random.between(-COVER_TILT, COVER_TILT);

  const element = createDecorationElement('cover', tilt);
  element.dataset['kind'] = kind;
  element.setAttribute('aria-hidden', 'true');

  const photo = document.createElement('div');
  photo.className = 'decoration__photo';
  photo.append(createImage(coverUrl, '', element));
  element.append(photo);

  if (kind === 'instant') {
    const caption = document.createElement('span');
    caption.className = 'decoration__caption';
    caption.textContent = lyric.song.album ?? lyric.song.title;
    const tape = document.createElement('span');
    tape.className = 'decoration__tape';
    element.append(caption, tape);
  } else {
    element.style.setProperty('--cut', scissorCut(random));
  }

  return { element, id: `cover-${lyric.id}`, tilt, anchorId: lyric.id, layer: 'above' };
}

/** Spreads stickers evenly through the lyrics, e.g. 2 stickers on 10 lyrics go by the 3rd and 8th. */
function stickerAnchor(lyrics: readonly Lyric[], index: number, count: number): Lyric | undefined {
  return lyrics[Math.floor(((index + 0.5) * lyrics.length) / count)];
}

function createSticker(sticker: Sticker, index: number, anchor: Lyric): WallDecoration {
  const random = createSeededRandom(`sticker:${index}:${sticker.url}`);
  const size = random.between(STICKER_SIZE_REM.min, STICKER_SIZE_REM.max);
  const tilt = random.between(-STICKER_TILT, STICKER_TILT);

  const element = createDecorationElement('sticker', tilt);
  element.style.setProperty('--size', `${size.toFixed(2)}rem`);
  if (sticker.alt === '') element.setAttribute('aria-hidden', 'true');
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

function createDecorationElement(type: 'cover' | 'sticker' | 'stain', tilt: number): HTMLElement {
  const element = document.createElement('div');
  element.className = `decoration decoration--${type}`;
  element.style.setProperty('--tilt', `${tilt.toFixed(2)}deg`);
  return element;
}

/**
 * A lazy-loaded image. If it fails to load, its decoration is marked so the stylesheet
 * can hide it, and the console says which file to fix.
 */
function createImage(url: string, alt: string, decoration: HTMLElement): HTMLImageElement {
  const image = document.createElement('img');
  image.src = url;
  image.alt = alt;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.draggable = false;
  image.addEventListener('error', () => {
    decoration.classList.add(MISSING_IMAGE_CLASS);
    console.warn(`Couldn't load the image ${url}. Check its path in content.json.`);
  });
  return image;
}

/** A slightly crooked four-sided `clip-path`, like a picture cut out with scissors. */
function scissorCut(random: SeededRandom): string {
  const jitter = () => `${(random.next() * CUT_JITTER * 100).toFixed(1)}%`;
  const far = () => `${(100 - random.next() * CUT_JITTER * 100).toFixed(1)}%`;
  return `polygon(${jitter()} ${jitter()}, ${far()} ${jitter()}, ${far()} ${far()}, ${jitter()} ${far()})`;
}
