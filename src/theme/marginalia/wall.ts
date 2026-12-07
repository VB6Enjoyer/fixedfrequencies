import './marginalia.css';
import type { Content } from '../../data/types';
import { createFilterDefinitions, WOOD_FILTER_ID } from './filters';
import { renderScrap } from './scrap';
import { pickScrapStyle } from './scrap-style';
import { keepWallLaidOut, type WallScrap } from './wall-layout';

/**
 * Renders the whole site in the Marginalia (scrapbook) theme into `root`, replacing
 * anything already there, and keeps the scraps arranged as the window changes.
 *
 * @returns a function that stops the automatic re-arranging.
 */
export function renderMarginalia(root: HTMLElement, content: Content): () => void {
  document.title = content.site.title;
  document.documentElement.classList.add('theme-marginalia');

  const heading = document.createElement('h1');
  heading.className = 'site-title';
  heading.textContent = content.site.title;

  const scraps: WallScrap[] = content.lyrics.map((lyric) => {
    const style = pickScrapStyle(lyric);
    return { element: renderScrap(lyric, style), tilt: style.tilt };
  });

  const wall = document.createElement('main');
  wall.className = 'wall';
  wall.append(...scraps.map(({ element }) => element));

  root.replaceChildren(createFilterDefinitions(), createDesk(), heading, wall);
  return keepWallLaidOut(wall, scraps);
}

function createDesk(): HTMLElement {
  const desk = document.createElement('div');
  desk.className = 'desk';
  desk.setAttribute('aria-hidden', 'true');
  desk.style.setProperty('--wood-filter', `url(#${WOOD_FILTER_ID})`);
  return desk;
}
