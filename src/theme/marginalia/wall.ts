import './marginalia.css';
import type { Content } from '../../data/types';
import { createFilterDefinitions, WOOD_FILTER_ID } from './filters';
import { enableInteractions } from './interactions';
import { renderScrap } from './scrap';
import { pickScrapStyle } from './scrap-style';
import { keepWallLaidOut, type WallScrap } from './wall-layout';

/**
 * Renders the whole site in the Marginalia (scrapbook) theme into `root`, replacing
 * anything already there, keeps the scraps arranged as the window changes, and makes
 * them flip to show their song.
 *
 * @returns a function that stops the automatic re-arranging and removes listeners.
 */
export function renderMarginalia(root: HTMLElement, content: Content): () => void {
  document.title = content.site.title;
  document.documentElement.classList.add('theme-marginalia');

  const header = document.createElement('header');
  const heading = document.createElement('h1');
  heading.className = 'site-title';
  heading.textContent = content.site.title;
  header.append(heading);

  const scraps: WallScrap[] = content.lyrics.map((lyric) => {
    const style = pickScrapStyle(lyric);
    const options = { translationLanguage: content.site.translationLanguage };
    return { element: renderScrap(lyric, style, options), tilt: style.tilt };
  });

  const wall = document.createElement('main');
  wall.className = 'wall';
  wall.append(...scraps.map(({ element }) => element));

  root.replaceChildren(createFilterDefinitions(), createDesk(), header, wall);
  const layout = keepWallLaidOut(wall, scraps);
  const disableInteractions = enableInteractions(wall, layout.ready);
  return () => {
    layout.stop();
    disableInteractions();
  };
}

function createDesk(): HTMLElement {
  const desk = document.createElement('div');
  desk.className = 'desk';
  desk.setAttribute('aria-hidden', 'true');
  desk.style.setProperty('--wood-filter', `url(#${WOOD_FILTER_ID})`);
  return desk;
}
