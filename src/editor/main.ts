import { CONTENT_PATH } from '../content-path';
import { mountEditor } from './editor';

const EDITOR_ROOT_ID = 'editor';

const root = document.getElementById(EDITOR_ROOT_ID);
if (!root) {
  throw new Error(`Missing #${EDITOR_ROOT_ID} element in editor/index.html`);
}

// The editor lives in the site's editor/ folder, so the site itself is one folder up,
// wherever it's published (such as username.github.io/fixedfrequencies/).
const siteUrl = new URL('../', window.location.href);

mountEditor(root, { contentUrl: new URL(CONTENT_PATH, siteUrl) });
