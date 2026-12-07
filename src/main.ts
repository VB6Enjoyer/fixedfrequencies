import { mountApp } from './app';
import { CONTENT_PATH } from './content-path';
import { loadContent } from './data/load';

const APP_ROOT_ID = 'app';

const root = document.getElementById(APP_ROOT_ID);
if (!root) {
  throw new Error(`Missing #${APP_ROOT_ID} element in index.html`);
}

// BASE_URL lets the site work under a sub-path, e.g. username.github.io/fixedfrequencies/.
const siteBaseUrl = new URL(import.meta.env.BASE_URL, window.location.href);
const contentUrl = new URL(CONTENT_PATH, siteBaseUrl);

void mountApp(root, () => loadContent(contentUrl));
