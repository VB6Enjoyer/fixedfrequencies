import { ContentError } from './data/content-error';
import { shuffleContent, type RandomNumber } from './data/shuffle';
import type { Content } from './data/types';
import { renderError } from './error-view';
import { renderMarginalia } from './theme/marginalia/wall';

/**
 * Loads the content and renders the site into `root`, replacing anything already there.
 * If loading fails, an explanation is rendered instead. Errors other than
 * {@link ContentError} are rethrown after rendering, so they still reach the console.
 *
 * @param loadContent supplies the site's content; injected so tests don't hit the network.
 * @param random orders a shuffled site; injected so tests can predict it.
 */
export async function mountApp(
  root: HTMLElement,
  loadContent: () => Promise<Content>,
  random: RandomNumber = Math.random,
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
  renderMarginalia(root, content.site.shuffle ? shuffleContent(content, random) : content);
}
