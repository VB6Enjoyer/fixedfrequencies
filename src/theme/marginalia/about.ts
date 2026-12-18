import type { Site } from '../../data/types';
import { applyScrapStyle } from './scrap';
import type { ScrapStyle } from './scrap-style';
import type { WallScrap } from './wall-layout';

export const ABOUT_ID = 'about';
const TITLE_ID = 'about-title';

export const ABOUT_TITLE = 'About this wall';
export const ABOUT_HINT =
  'Click a scrap, or tab to it and press Enter, to see the song it’s from, a translation and where to listen. Click a picture to look closer.';
export const LYRICS_CREDIT = 'All lyrics belong to their artists and songwriters.';

// Always the same typed index card, so it reads as a note from the owner, not a lyric.
const ABOUT_STYLE: ScrapStyle = {
  paper: 'index-card',
  ink: 'typewriter',
  tape: 'top',
  tilt: -1.5,
  tapeTilt: 2,
  textureVariant: 1,
  minWidthRem: 15,
};

/**
 * Renders the note at the start of the wall: what the site is (its description from
 * content.json), how to use it, and a credit saying the lyrics belong to their artists.
 * It's laid out like a scrap but doesn't flip.
 */
export function renderAboutScrap(site: Site): WallScrap {
  const element = document.createElement('section');
  element.className = 'scrap scrap--about';
  element.id = ABOUT_ID;
  element.setAttribute('aria-labelledby', TITLE_ID);
  element.dataset['paper'] = ABOUT_STYLE.paper;
  element.dataset['ink'] = ABOUT_STYLE.ink;
  element.dataset['tape'] = ABOUT_STYLE.tape;
  applyScrapStyle(element, ABOUT_STYLE);

  const title = createText('h2', 'scrap__about-title', ABOUT_TITLE);
  title.id = TITLE_ID;
  const text = document.createElement('div');
  text.className = 'scrap__text';
  text.append(
    title,
    createText('p', 'scrap__about-description', site.description),
    createText('p', 'scrap__about-hint', ABOUT_HINT),
    createText('p', 'scrap__credit', LYRICS_CREDIT),
  );

  const paper = document.createElement('div');
  paper.className = 'scrap__paper';
  paper.setAttribute('aria-hidden', 'true');
  const face = document.createElement('div');
  face.className = 'scrap__face scrap__face--front';
  face.append(paper, text);
  const inner = document.createElement('div');
  inner.className = 'scrap__inner';
  inner.append(face);

  const tape = document.createElement('span');
  tape.className = 'scrap__tape';
  tape.setAttribute('aria-hidden', 'true');
  element.append(inner, tape);

  return { element, tilt: ABOUT_STYLE.tilt };
}

function createText(tag: 'h2' | 'p', className: string, text: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}
