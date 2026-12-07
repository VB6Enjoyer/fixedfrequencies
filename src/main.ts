import { mountApp } from './app';

const APP_ROOT_ID = 'app';

const root = document.getElementById(APP_ROOT_ID);
if (!root) {
  throw new Error(`Missing #${APP_ROOT_ID} element in index.html`);
}
mountApp(root);
