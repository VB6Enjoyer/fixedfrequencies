import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { CONTENT_PATH } from '../src/content-path.ts';
import { SITE_DEFAULTS } from '../src/data/site-defaults.ts';

/** Class the theme's styles hang off; the prerendered header needs it to look right. */
const THEME_CLASS = 'theme-marginalia';

/** The picture shown when the site is shared, in `public/`. */
export const SOCIAL_PREVIEW = { file: 'social-preview.jpg', width: 1200, height: 630 } as const;

/** What the shell needs from content.json's `site`. */
export interface ShellSite {
  title: string;
  description: string;
  /** Address of the published site's home page, when the author gave one. */
  url?: string;
}

export interface ShellOptions {
  /** URL of content.json as the page will request it, e.g. `/content/content.json`. */
  contentHref: string;
  /** The site's details, or `undefined` when content.json couldn't be read. */
  site: ShellSite | undefined;
}

/**
 * Fills `index.html`'s empty shell so something shows before any script runs:
 * - a preload for content.json, so it downloads alongside the scripts instead of after;
 * - the site title as the tab title and page heading, in the theme's markup, which the
 *   app then replaces with the same thing;
 * - a description and the tags link previews read. Previews need the picture's full
 *   address, so it's only given when the site's `url` is known.
 * Without site details only the preload is added; the app reports the content problem
 * itself.
 */
export function fillShell(html: string, { contentHref, site }: ShellOptions): string {
  const preload = `<link rel="preload" href="${escapeHtml(contentHref)}" as="fetch" crossorigin />`;
  let filled = html.replace(/(<\/title>)/, `$1\n    ${preload}`);
  if (site === undefined) return filled;

  const safeTitle = escapeHtml(site.title);
  filled = filled
    .replace(/(<\/title>)/, `$1\n    ${metaTags(site).join('\n    ')}`)
    .replace(/<title>[^<]*<\/title>/, `<title>${safeTitle}</title>`)
    .replace(/<html([^>]*)>/, `<html$1 class="${THEME_CLASS}">`)
    .replace(
      '<div id="app"></div>',
      `<div id="app"><header><h1 class="site-title">${safeTitle}</h1></header></div>`,
    );
  return filled;
}

function metaTags(site: ShellSite): string[] {
  const tags: [string, string, string][] = [
    ['name', 'description', site.description],
    ['property', 'og:type', 'website'],
    ['property', 'og:title', site.title],
    ['property', 'og:description', site.description],
    ['name', 'twitter:card', site.url === undefined ? 'summary' : 'summary_large_image'],
  ];
  if (site.url !== undefined) {
    tags.push(
      ['property', 'og:url', site.url],
      ['property', 'og:image', socialPreviewUrl(site.url)],
      ['property', 'og:image:width', String(SOCIAL_PREVIEW.width)],
      ['property', 'og:image:height', String(SOCIAL_PREVIEW.height)],
    );
  }
  return tags.map(
    ([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}" />`,
  );
}

// The picture sits next to index.html, so resolve it against the site's folder: with
// `https://me.example/wall` that's `https://me.example/wall/social-preview.jpg`.
function socialPreviewUrl(siteUrl: string): string {
  const folder = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return new URL(SOCIAL_PREVIEW.file, folder).href;
}

/**
 * Vite plugin that runs fillShell with the site details from `public/content/content.json`,
 * on the wall's own page only (not the editor's).
 */
export function prerenderShell(): Plugin {
  let wallPage = '';
  let contentFile = '';
  let contentHref = '';
  let warn: (message: string) => void = () => {};
  return {
    name: 'fixedfrequencies:prerender-shell',
    configResolved(config) {
      wallPage = path.resolve(config.root, 'index.html');
      contentFile = path.join(config.publicDir, CONTENT_PATH);
      contentHref = `${config.base}${CONTENT_PATH}`;
      warn = (message) => config.logger.warn(message);
    },
    transformIndexHtml(html, { filename }) {
      if (path.resolve(filename) !== wallPage) return html;
      return fillShell(html, { contentHref, site: readSite(contentFile, warn) });
    },
  };
}

/**
 * Reads the site details from content.json. The app validates the whole file when it
 * loads, so this only takes what's usable and leaves the rest to defaults.
 */
function readSite(file: string, warn: (message: string) => void): ShellSite | undefined {
  let site: Record<string, unknown> | undefined;
  try {
    const content: unknown = JSON.parse(readFileSync(file, 'utf8'));
    site = (content as { site?: Record<string, unknown> }).site;
  } catch (error) {
    // The page still works: it loads the file itself and shows what's wrong with it.
    warn(`Couldn't read the site details from ${file}: ${String(error)}`);
    return undefined;
  }
  const title = nonBlankString(site?.['title']);
  if (title === undefined) return undefined;
  const url = site?.['url'];
  return {
    title,
    description: nonBlankString(site?.['description'])?.trim() ?? SITE_DEFAULTS.description,
    ...(typeof url === 'string' && isHttpsUrl(url) && { url }),
  };
}

function nonBlankString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function isHttpsUrl(text: string): boolean {
  try {
    return new URL(text).protocol === 'https:';
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
