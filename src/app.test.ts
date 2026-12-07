import { describe, expect, it } from 'vitest';
import { mountApp, SITE_TITLE } from './app';

describe('mountApp', () => {
  it('renders the site title as the page heading', () => {
    const root = document.createElement('div');

    mountApp(root);

    expect(root.querySelector('h1')?.textContent).toBe(SITE_TITLE);
  });

  it('replaces whatever the root already contained', () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>stale</p>';

    mountApp(root);

    expect(root.querySelector('p')).toBeNull();
    expect(root.children).toHaveLength(1);
  });
});
