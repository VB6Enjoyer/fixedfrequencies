import { ContentError } from './data/content-error';

const CONTENT_FILE_HINT = 'Fix public/content/content.json, save it and reload the page.';
const UNEXPECTED_ERROR_HINT =
  'Something went wrong while building the page. Details are in the browser console.';

/**
 * Replaces the page with a readable explanation of what went wrong. Content errors list
 * each problem so whoever edits `content.json` can fix it; anything else gets a short
 * generic message. Text is inserted with `textContent`, never as HTML.
 */
export function renderError(root: HTMLElement, error: unknown): void {
  const section = document.createElement('section');
  section.setAttribute('role', 'alert');
  section.className = 'load-error';

  const heading = document.createElement('h1');
  const hint = document.createElement('p');

  if (error instanceof ContentError) {
    heading.textContent =
      error.problems.length === 1
        ? 'The content file has a problem'
        : `The content file has ${error.problems.length} problems`;
    hint.textContent = CONTENT_FILE_HINT;
    const list = document.createElement('ul');
    list.append(...error.problems.map(createListItem));
    section.append(heading, list, hint);
  } else {
    heading.textContent = 'The page failed to load';
    hint.textContent = UNEXPECTED_ERROR_HINT;
    section.append(heading, hint);
  }

  root.replaceChildren(section);
}

function createListItem(text: string): HTMLLIElement {
  const item = document.createElement('li');
  item.textContent = text;
  return item;
}
