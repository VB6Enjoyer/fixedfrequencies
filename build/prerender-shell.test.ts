import { describe, expect, it } from 'vitest';
import { fillShell } from './prerender-shell';

const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <title>placeholder</title>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>`;

const CONTENT_HREF = '/site/content/content.json';

describe('fillShell', () => {
  it('preloads content.json so it downloads alongside the scripts', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, title: 'My lyrics' });

    expect(html).toContain(
      '<link rel="preload" href="/site/content/content.json" as="fetch" crossorigin />',
    );
  });

  it('shows the site title as the tab title and page heading before any script runs', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, title: 'My lyrics' });

    expect(html).toContain('<title>My lyrics</title>');
    expect(html).toContain(
      '<div id="app"><header><h1 class="site-title">My lyrics</h1></header></div>',
    );
  });

  it('turns on the theme so the early heading is already styled', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, title: 'My lyrics' });

    expect(html).toContain('<html lang="en" class="theme-marginalia">');
  });

  it('escapes the title instead of inserting it as HTML', () => {
    const html = fillShell(SHELL, {
      contentHref: CONTENT_HREF,
      title: '<img src=x onerror=alert(1)> & "quotes"',
    });

    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;quotes&quot;');
    expect(html).not.toContain('<img');
  });

  it('leaves the shell empty but still preloads when there is no title', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, title: undefined });

    expect(html).toContain('<div id="app"></div>');
    expect(html).toContain('<title>placeholder</title>');
    expect(html).toContain('rel="preload"');
  });
});
