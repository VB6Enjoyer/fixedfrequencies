import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test as base, type Route } from '@playwright/test';

/**
 * The browser tests run against a frozen copy of the sample content in `e2e/fixtures/content/`,
 * not the site's own `public/content/`. Forks replace that folder with their own lyrics and
 * images, and the tests must keep passing for them.
 */
const FIXTURE_DIR = path.resolve(import.meta.dirname, 'fixtures/content');

/** Matches a request for anything in the content folder, wherever the site is served from. */
const CONTENT_REQUEST = /\/content\/(.+)$/;

/** The fixture's site settings, for tests that check what the page shows. */
export const FIXTURE_SITE = (
  JSON.parse(readFileSync(path.join(FIXTURE_DIR, 'content.json'), 'utf8')) as {
    site: { title: string; description: string; repository: string };
  }
).site;

/**
 * The site's own settings from `public/content/content.json`. The build writes these into
 * `index.html` (title, description, link-preview tags), so tests of that markup compare
 * against them rather than the fixture.
 */
export const SHIPPED_SITE = (
  JSON.parse(readFileSync('public/content/content.json', 'utf8')) as {
    site: { title: string; description?: string; url?: string };
  }
).site;

/** Whether `url` asks for a file in the content folder. */
export function isContentRequest(url: URL): boolean {
  return CONTENT_REQUEST.test(url.pathname);
}

/** Answers a content-folder request with the fixture's copy, or 404 if it has none. */
export async function fulfillFromFixture(route: Route): Promise<void> {
  const { pathname } = new URL(route.request().url());
  const relativePath = decodeURIComponent(CONTENT_REQUEST.exec(pathname)?.[1] ?? '');
  const file = path.resolve(FIXTURE_DIR, relativePath);
  const insideFixture = file.startsWith(`${FIXTURE_DIR}${path.sep}`);
  try {
    if (!insideFixture) throw new Error(`${relativePath} is outside the fixture folder`);
    await route.fulfill({ body: readFileSync(file), contentType: contentTypeOf(file) });
  } catch {
    await route.fulfill({ status: 404, body: `No fixture file for ${relativePath}` });
  }
}

const CONTENT_TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

function contentTypeOf(file: string): string {
  return CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * Playwright's `test`, with every page serving the fixture content. A test can still serve
 * other content with `page.route` (see `openSite`): page routes take precedence over this
 * context route.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.route(isContentRequest, fulfillFromFixture);
    await use(context);
  },
});

export { expect } from '@playwright/test';
