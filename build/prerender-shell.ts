import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { CONTENT_PATH } from '../src/content-path.ts';

/** Class the theme's styles hang off; the prerendered header needs it to look right. */
const THEME_CLASS = 'theme-marginalia';

export interface ShellOptions {
  /** URL of content.json as the page will request it, e.g. `/content/content.json`. */
  contentHref: string;
  /** The site's title, or `undefined` when content.json couldn't be read. */
  title: string | undefined;
}

/**
 * Fills `index.html`'s empty shell so something shows before any script runs:
 * - a preload for content.json, so it downloads alongside the scripts instead of after;
 * - the site title as the tab title and page heading, in the theme's markup, which the
 *   app then replaces with the same thing.
 * Without a title only the preload is added; the app reports the content problem itself.
 */
export function fillShell(html: string, { contentHref, title }: ShellOptions): string {
  const preload = `<link rel="preload" href="${escapeHtml(contentHref)}" as="fetch" crossorigin />`;
  let filled = html.replace(/(<\/title>)/, `$1\n    ${preload}`);
  if (title === undefined) return filled;

  const safeTitle = escapeHtml(title);
  filled = filled
    .replace(/<title>[^<]*<\/title>/, `<title>${safeTitle}</title>`)
    .replace(/<html([^>]*)>/, `<html$1 class="${THEME_CLASS}">`)
    .replace(
      '<div id="app"></div>',
      `<div id="app"><header><h1 class="site-title">${safeTitle}</h1></header></div>`,
    );
  return filled;
}

/** Vite plugin that runs fillShell with the title from `public/content/content.json`. */
export function prerenderShell(): Plugin {
  let contentFile = '';
  let contentHref = '';
  let warn: (message: string) => void = () => {};
  return {
    name: 'fixedfrequencies:prerender-shell',
    configResolved(config) {
      contentFile = path.join(config.publicDir, CONTENT_PATH);
      contentHref = `${config.base}${CONTENT_PATH}`;
      warn = (message) => config.logger.warn(message);
    },
    transformIndexHtml(html) {
      return fillShell(html, { contentHref, title: readSiteTitle(contentFile, warn) });
    },
  };
}

function readSiteTitle(file: string, warn: (message: string) => void): string | undefined {
  try {
    const content: unknown = JSON.parse(readFileSync(file, 'utf8'));
    const title = (content as { site?: { title?: unknown } }).site?.title;
    return typeof title === 'string' && title.trim() !== '' ? title : undefined;
  } catch (error) {
    // The page still works: it loads the file itself and shows what's wrong with it.
    warn(`Couldn't read the site title from ${file}: ${String(error)}`);
    return undefined;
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
