import { describe, expect, it } from 'vitest';
import { fillShell, type ShellSite } from './prerender-shell';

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

function site(extra: Partial<ShellSite> = {}): ShellSite {
  return { title: 'My lyrics', description: 'Songs I like.', ...extra };
}

describe('fillShell', () => {
  it('preloads content.json so it downloads alongside the scripts', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, site: site() });

    expect(html).toContain(
      '<link rel="preload" href="/site/content/content.json" as="fetch" crossorigin />',
    );
  });

  it('shows the site title as the tab title and page heading before any script runs', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, site: site() });

    expect(html).toContain('<title>My lyrics</title>');
    expect(html).toContain(
      '<div id="app"><header><h1 class="site-title">My lyrics</h1></header></div>',
    );
  });

  it('turns on the theme so the early heading is already styled', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, site: site() });

    expect(html).toContain('<html lang="en" class="theme-marginalia">');
  });

  it('escapes the title instead of inserting it as HTML', () => {
    const html = fillShell(SHELL, {
      contentHref: CONTENT_HREF,
      site: site({ title: '<img src=x onerror=alert(1)> & "quotes"' }),
    });

    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;quotes&quot;');
    expect(html).not.toContain('<img');
  });

  it('describes the site for search engines and link previews', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, site: site() });

    expect(html).toContain('<meta name="description" content="Songs I like." />');
    expect(html).toContain('<meta property="og:title" content="My lyrics" />');
    expect(html).toContain('<meta property="og:description" content="Songs I like." />');
  });

  it('leaves out the preview picture when the site address is unknown', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, site: site() });

    expect(html).not.toContain('og:image');
    expect(html).toContain('<meta name="twitter:card" content="summary" />');
  });

  it('gives the preview picture’s full address inside the site’s folder', () => {
    const html = fillShell(SHELL, {
      contentHref: CONTENT_HREF,
      site: site({ url: 'https://me.example/wall' }),
    });

    expect(html).toContain(
      '<meta property="og:image" content="https://me.example/wall/social-preview.jpg" />',
    );
    expect(html).toContain('<meta property="og:url" content="https://me.example/wall" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it('escapes the description instead of inserting it as HTML', () => {
    const html = fillShell(SHELL, {
      contentHref: CONTENT_HREF,
      site: site({ description: '"><script>alert(1)</script>' }),
    });

    expect(html).toContain('content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"');
    expect(html).not.toContain('<script>');
  });

  it('leaves the shell empty but still preloads when there is no title', () => {
    const html = fillShell(SHELL, { contentHref: CONTENT_HREF, site: undefined });

    expect(html).toContain('<div id="app"></div>');
    expect(html).toContain('<title>placeholder</title>');
    expect(html).toContain('rel="preload"');
    expect(html).not.toContain('<meta');
  });
});
