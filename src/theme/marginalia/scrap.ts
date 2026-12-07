import type { Lyric } from '../../data/types';
import { INK_FILTER_ID, paperFilterId } from './filters';
import { INK_COLORS, PAPER_COLORS, PAPER_EDGES, TAPE_STRIP_COUNTS } from './materials';
import type { ScrapStyle } from './scrap-style';

/**
 * Renders one lyric as a paper scrap.
 *
 * Structure: a decorative paper layer (texture filter), the lyric as real, selectable
 * text, a visually hidden caption naming the song for screen readers, and tape strips.
 * All content goes in via `textContent`; style values come from {@link ScrapStyle}.
 */
export function renderScrap(lyric: Lyric, style: ScrapStyle): HTMLElement {
  const scrap = document.createElement('figure');
  scrap.className = 'scrap';
  scrap.id = lyric.id;
  scrap.dataset['paper'] = style.paper;
  scrap.dataset['ink'] = style.ink;
  scrap.dataset['tape'] = style.tape;
  scrap.style.setProperty('--tilt', `${style.tilt.toFixed(2)}deg`);
  scrap.style.setProperty('--tape-tilt', `${style.tapeTilt.toFixed(2)}deg`);
  scrap.style.setProperty('--min-width', `${style.minWidthRem.toFixed(2)}rem`);
  scrap.style.setProperty('--paper-color', PAPER_COLORS[style.paper]);
  scrap.style.setProperty('--ink-color', INK_COLORS[style.ink]);
  scrap.style.setProperty(
    '--paper-filter',
    `url(#${paperFilterId(PAPER_EDGES[style.paper], style.textureVariant)})`,
  );
  scrap.style.setProperty('--ink-filter', `url(#${INK_FILTER_ID})`);

  scrap.append(
    createPaper(),
    createLyricText(lyric),
    createCaption(lyric),
    ...createTape(TAPE_STRIP_COUNTS[style.tape]),
  );
  return scrap;
}

function createPaper(): HTMLElement {
  const paper = document.createElement('div');
  paper.className = 'scrap__paper';
  paper.setAttribute('aria-hidden', 'true');
  return paper;
}

// Each lyric line is its own block, so a line that wraps on a narrow screen gets a
// hanging indent and can't be mistaken for the artist's own line break.
function createLyricText(lyric: Lyric): HTMLElement {
  const quote = document.createElement('blockquote');
  quote.className = 'scrap__text';
  quote.append(...lyric.text.split('\n').map(createLine));
  if (lyric.lang) {
    quote.lang = lyric.lang;
  }
  return quote;
}

function createLine(text: string): HTMLElement {
  const line = document.createElement('span');
  line.className = 'scrap__line';
  line.textContent = text;
  return line;
}

// Hidden for now: the song is revealed visually by the hover peek and flip in step 5.
function createCaption(lyric: Lyric): HTMLElement {
  const caption = document.createElement('figcaption');
  caption.className = 'visually-hidden';
  caption.textContent = `${lyric.song.title}, by ${lyric.song.artist}`;
  return caption;
}

function createTape(stripCount: number): HTMLElement[] {
  return Array.from({ length: stripCount }, (_, index) => {
    const strip = document.createElement('span');
    strip.className = 'scrap__tape';
    strip.dataset['strip'] = String(index);
    strip.setAttribute('aria-hidden', 'true');
    return strip;
  });
}
