import type { Lyric, Song } from '../../data/types';
import { INK_FILTER_ID, paperFilterId } from './filters';
import { paperTextureProperty } from './paper-texture';
import { INK_COLORS, PAPER_COLORS, PAPER_EDGES, TAPE_STRIP_COUNTS } from './materials';
import type { ScrapStyle } from './scrap-style';

export interface ScrapOptions {
  /** Language translations are written in, for the translation's `lang` attribute. */
  translationLanguage: string;
}

interface ListeningLink {
  label: string;
  symbol: string;
  url: string;
}

/** Suffix of the back face's ID, which the flip button points at with `aria-controls`. */
const DETAILS_ID_SUFFIX = '-details';
const NEW_TAB_NOTE = ' (opens in a new tab)';

/** ID of a scrap's back face (the song details) for a given lyric ID. */
export function detailsId(lyricId: string): string {
  return `${lyricId}${DETAILS_ID_SUFFIX}`;
}

/**
 * Renders one lyric as a two-sided paper scrap.
 *
 * Front: textured paper, the lyric as real, selectable text, and the song pencilled faintly
 * in the margin (shown on hover). Back: song, artist, album, year, translation and
 * listening links. A button over the scrap flips it for keyboard and screen reader users;
 * the back starts `inert` so its links can't be reached until it's turned over.
 * All content goes in via `textContent`.
 */
export function renderScrap(lyric: Lyric, style: ScrapStyle, options: ScrapOptions): HTMLElement {
  const scrap = document.createElement('figure');
  scrap.className = 'scrap';
  scrap.id = lyric.id;
  scrap.dataset['paper'] = style.paper;
  scrap.dataset['ink'] = style.ink;
  scrap.dataset['tape'] = style.tape;
  applyScrapStyle(scrap, style);

  const inner = document.createElement('div');
  inner.className = 'scrap__inner';
  inner.append(createFront(lyric), createFlipButton(lyric), createBack(lyric, options));

  scrap.append(inner, createCaption(lyric.song), ...createTape(TAPE_STRIP_COUNTS[style.tape]));
  if (style.tape === 'clip') scrap.append(createPaperClip());
  return scrap;
}

/** Sets the stylesheet's per-scrap properties (paper, ink, tilt, tape...) on a scrap element. */
export function applyScrapStyle(scrap: HTMLElement, style: ScrapStyle): void {
  const properties: Record<string, string> = {
    '--tilt': `${style.tilt.toFixed(2)}deg`,
    '--tape-tilt': `${style.tapeTilt.toFixed(2)}deg`,
    '--min-width': `${style.minWidthRem.toFixed(2)}rem`,
    '--paper-color': PAPER_COLORS[style.paper],
    '--ink-color': INK_COLORS[style.ink],
    // Links and notes reuse inks whose contrast on every paper is tested.
    '--link-color': INK_COLORS.ballpoint,
    '--note-color': INK_COLORS.pencil,
    '--paper-filter': `url(#${paperFilterId(PAPER_EDGES[style.paper], style.textureVariant)})`,
    '--paper-texture': `var(${paperTextureProperty(PAPER_EDGES[style.paper], style.textureVariant)})`,
    '--ink-filter': `url(#${INK_FILTER_ID})`,
  };
  for (const [name, value] of Object.entries(properties)) {
    scrap.style.setProperty(name, value);
  }
}

function createFront(lyric: Lyric): HTMLElement {
  const front = createElement('div', 'scrap__face scrap__face--front');
  front.append(createPaper(), createLyricText(lyric), createPeek(lyric.song));
  return front;
}

function createBack(lyric: Lyric, options: ScrapOptions): HTMLElement {
  const back = createElement('div', 'scrap__face scrap__face--back');
  back.id = detailsId(lyric.id);
  back.inert = true;

  const details = createElement('div', 'scrap__details');
  details.append(createElement('p', 'scrap__song-title', lyric.song.title));
  details.append(createElement('p', 'scrap__artist', lyric.song.artist));

  const release = describeRelease(lyric.song);
  if (release) {
    details.append(createElement('p', 'scrap__release', release));
  }
  if (lyric.translation) {
    details.append(createTranslation(lyric.translation, options.translationLanguage));
  }
  const links = createListeningLinks(lyric.song);
  if (links) {
    details.append(links);
  }

  back.append(createPaper(), details);
  return back;
}

function createPaper(): HTMLElement {
  const paper = createElement('div', 'scrap__paper');
  paper.setAttribute('aria-hidden', 'true');
  return paper;
}

// Each lyric line is its own block, so a line that wraps on a narrow screen gets a
// hanging indent and can't be mistaken for the artist's own line break.
function createLyricText(lyric: Lyric): HTMLElement {
  const quote = createElement('blockquote', 'scrap__text');
  quote.append(...lyric.text.split('\n').map((line) => createElement('span', 'scrap__line', line)));
  if (lyric.lang) {
    quote.lang = lyric.lang;
  }
  return quote;
}

// Purely visual: screen readers get the same information from the figcaption.
function createPeek(song: Song): HTMLElement {
  const peek = createElement('span', 'scrap__peek', `${song.title} · ${song.artist}`);
  peek.setAttribute('aria-hidden', 'true');
  return peek;
}

function createFlipButton(lyric: Lyric): HTMLElement {
  const button = createElement('button', 'scrap__flip');
  button.type = 'button';
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', detailsId(lyric.id));
  button.append(createElement('span', 'visually-hidden', `About “${lyric.song.title}”`));
  return button;
}

function createCaption(song: Song): HTMLElement {
  return createElement('figcaption', 'visually-hidden', `${song.title}, by ${song.artist}`);
}

function describeRelease(song: Song): string | undefined {
  if (song.album && song.year !== undefined) return `${song.album} (${song.year})`;
  if (song.album) return song.album;
  if (song.year !== undefined) return String(song.year);
  return undefined;
}

function createTranslation(translation: string, language: string): HTMLElement {
  const block = createElement('div', 'scrap__translation');
  block.append(createElement('p', 'scrap__label', 'translation'));
  const text = createElement('p', 'scrap__translation-text');
  text.lang = language;
  text.append(...translation.split('\n').map((line) => createElement('span', 'scrap__line', line)));
  block.append(text);
  return block;
}

function createListeningLinks(song: Song): HTMLElement | undefined {
  const links: ListeningLink[] = [];
  if (song.links.spotify) links.push({ label: 'Spotify', symbol: '♪', url: song.links.spotify });
  if (song.links.youtube) links.push({ label: 'YouTube', symbol: '▶', url: song.links.youtube });
  if (links.length === 0) return undefined;

  const list = createElement('ul', 'scrap__links');
  for (const link of links) {
    const anchor = createElement('a');
    anchor.href = link.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    const symbol = createElement('span', 'scrap__link-symbol', link.symbol);
    symbol.setAttribute('aria-hidden', 'true');
    anchor.append(
      symbol,
      document.createTextNode(link.label),
      createElement('span', 'visually-hidden', NEW_TAB_NOTE),
    );
    const item = createElement('li');
    item.append(anchor);
    list.append(item);
  }
  return list;
}

function createTape(stripCount: number): HTMLElement[] {
  return Array.from({ length: stripCount }, (_, index) => {
    const strip = createElement('span', 'scrap__tape');
    strip.dataset['strip'] = String(index);
    strip.setAttribute('aria-hidden', 'true');
    return strip;
  });
}

// A bent-wire clip, drawn as one stroke. The markup is a constant, never content.
const PAPER_CLIP_MARKUP = `
  <svg viewBox="0 0 16 40" focusable="false">
    <path d="M5 12 V31 a3 3 0 0 0 6 0 V7 a5 5 0 0 0 -10 0 V32 a7 7 0 0 0 14 0 V12"
          fill="none" stroke-width="2" stroke-linecap="round"/>
  </svg>`;

function createPaperClip(): HTMLElement {
  const clip = createElement('span', 'scrap__clip');
  clip.setAttribute('aria-hidden', 'true');
  clip.innerHTML = PAPER_CLIP_MARKUP;
  return clip;
}

function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
