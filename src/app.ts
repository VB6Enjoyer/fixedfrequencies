import { ContentError } from './data/content-error';
import type { Content, Lyric } from './data/types';
import { renderError } from './error-view';

/**
 * Loads the content and renders the site into `root`, replacing anything already there.
 * If loading fails, an explanation is rendered instead. Errors other than
 * {@link ContentError} are rethrown after rendering, so they still reach the console.
 *
 * @param loadContent supplies the site's content; injected so tests don't hit the network.
 */
export async function mountApp(
  root: HTMLElement,
  loadContent: () => Promise<Content>,
): Promise<void> {
  let content: Content;
  try {
    content = await loadContent();
  } catch (error) {
    renderError(root, error);
    if (error instanceof ContentError) {
      return;
    }
    throw error;
  }
  renderContent(root, content);
}

// Plain, unstyled rendering so the content pipeline can be checked end to end.
// The Marginalia theme replaces this in step 3 of docs/plan.md.
function renderContent(root: HTMLElement, content: Content): void {
  document.title = content.site.title;
  const heading = document.createElement('h1');
  heading.textContent = content.site.title;
  root.replaceChildren(heading, ...content.lyrics.map(renderLyric));
}

function renderLyric(lyric: Lyric): HTMLElement {
  const figure = document.createElement('figure');
  figure.id = lyric.id;

  const quote = document.createElement('blockquote');
  quote.textContent = lyric.text;
  quote.style.whiteSpace = 'pre-line';
  if (lyric.lang) {
    quote.lang = lyric.lang;
  }

  const caption = document.createElement('figcaption');
  caption.textContent = `${lyric.song.title} — ${lyric.song.artist}`;

  figure.append(quote, caption);
  return figure;
}
