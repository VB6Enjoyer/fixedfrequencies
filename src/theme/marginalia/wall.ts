import './marginalia.css';
import { filterByTags } from '../../data/tag-filter';
import type { Content, Site } from '../../data/types';
import { renderAboutScrap } from './about';
import { enableCloseUps } from './closeup';
import { createDecorations } from './decorations';
import { createFilterDefinitions, WOOD_FILTER_ID } from './filters';
import { enableInteractions } from './interactions';
import { applyPaperTextures } from './paper-texture';
import { placeOnScroll } from './placement';
import { renderScrap } from './scrap';
import { pickScrapStyle } from './scrap-style';
import { createTagFilter } from './tag-filter';
import { keepWallLaidOut, type WallDecoration, type WallScrap } from './wall-layout';

/**
 * Renders the whole site in the Marginalia (scrapbook) theme into `root`, replacing
 * anything already there: the title, an about note, lyric scraps with album covers,
 * stickers and stains around them, and a footer. Keeps everything arranged as the window
 * changes and makes scraps flip to show their song. When the site has `dropIn` on, things
 * are put on the wall as they scroll into view. When it has `tagFilter` on, a filter under
 * the title redraws the wall with the lyrics whose tags the visitor picks.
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

  const wall = document.createElement('main');
  wall.className = 'wall';

  root.replaceChildren(
    createFilterDefinitions(),
    createDesk(),
    header,
    wall,
    createFooter(content.site),
  );
  applyPaperTextures(root);
  let stopWall = fillWall(wall, content);

  if (content.site.tagFilter) {
    header.append(
      createTagFilter(content.lyrics, (choice) => {
        stopWall();
        forgetFlippedScrap();
        stopWall = fillWall(wall, filterByTags(content, choice));
      }),
    );
  }
  return () => stopWall();
}

/**
 * Puts the about note, the lyric scraps and their decorations on the wall, replacing what
 * was there, and keeps them laid out and interactive (and, with `dropIn`, placed as they
 * scroll into view).
 *
 * @returns a function that stops all of that.
 */
function fillWall(wall: HTMLElement, content: Content): () => void {
  const scraps: WallScrap[] = content.lyrics.map((lyric) => {
    const style = pickScrapStyle(lyric);
    const options = { translationLanguage: content.site.translationLanguage };
    return { element: renderScrap(lyric, style, options), tilt: style.tilt };
  });

  const about = renderAboutScrap(content.site);
  const decorations = createDecorations(content);
  wall.replaceChildren(about.element, ...stackingOrder(scraps, decorations));

  const layout = keepWallLaidOut(wall, [about, ...scraps], decorations);
  const disableInteractions = enableInteractions(wall, layout.ready);
  const disableCloseUps = enableCloseUps(wall);
  // Off by default: each arrival animation costs a redraw, which shows as stutter on slower computers.
  const stopPlacing = content.site.dropIn
    ? placeOnScroll(
        [
          about.element,
          ...scraps.map(({ element }) => element),
          ...decorations.filter(({ layer }) => layer === 'above').map(({ element }) => element),
        ],
        layout.ready,
      )
    : () => {};
  return () => {
    layout.stop();
    disableInteractions();
    disableCloseUps();
    stopPlacing();
  };
}

// A redrawn wall would otherwise turn the scrap in the address over again and scroll to it.
function forgetFlippedScrap(): void {
  const { pathname, search, hash } = window.location;
  if (hash !== '') history.replaceState(history.state, '', `${pathname}${search}`);
}

function createDesk(): HTMLElement {
  const desk = document.createElement('div');
  desk.className = 'desk';
  desk.setAttribute('aria-hidden', 'true');
  desk.style.setProperty('--wood-filter', `url(#${WOOD_FILTER_ID})`);
  return desk;
}

// Later elements paint on top: stains lie under all the paper, and each cover or sticker
// sits on its own scrap but under the scraps that come after it.
function stackingOrder(
  scraps: readonly WallScrap[],
  decorations: readonly WallDecoration[],
): HTMLElement[] {
  const below = decorations.filter((decoration) => decoration.layer === 'below');
  const above = decorations.filter((decoration) => decoration.layer === 'above');
  return [
    ...below.map(({ element }) => element),
    ...scraps.flatMap(({ element }) => [
      element,
      ...above
        .filter((decoration) => decoration.anchorId === element.id)
        .map((decoration) => decoration.element),
    ]),
  ];
}

// A pencilled note at the bottom of the desk pointing to where the site can be copied.
function createFooter(site: Site): HTMLElement {
  const footer = document.createElement('footer');
  footer.className = 'site-footer';
  const note = document.createElement('p');
  const link = document.createElement('a');
  link.href = site.repositoryUrl;
  link.textContent = 'Make your own';
  note.append('Want a wall like this? ', link, '. The whole site is free to copy.');
  footer.append(note);
  return footer;
}
