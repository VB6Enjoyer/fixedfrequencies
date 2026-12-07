import './marginalia.css';
import type { Content } from '../../data/types';
import { createFilterDefinitions } from './filters';
import { renderScrap } from './scrap';
import { pickScrapStyle } from './scrap-style';

/**
 * Renders the whole site in the Marginalia (scrapbook) theme into `root`, replacing
 * anything already there.
 */
export function renderMarginalia(root: HTMLElement, content: Content): void {
  document.title = content.site.title;
  document.documentElement.classList.add('theme-marginalia');

  const heading = document.createElement('h1');
  heading.className = 'site-title';
  heading.textContent = content.site.title;

  // Simple wrapping flow for now; the scattered desk layout arrives in step 4.
  const wall = document.createElement('main');
  wall.className = 'wall';
  wall.append(...content.lyrics.map((lyric) => renderScrap(lyric, pickScrapStyle(lyric))));

  root.replaceChildren(createFilterDefinitions(), heading, wall);
}
