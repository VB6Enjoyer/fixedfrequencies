import type { Page } from '@playwright/test';
import { expect, fulfillFromFixture, isContentRequest, test } from './test';
import { waitForLayout } from './helpers';

// GitHub Pages serves a project site from a folder named after the repository, e.g.
// username.github.io/fixedfrequencies/. These tests serve the build from such a folder and
// refuse anything requested outside it, so a root-relative path fails here, as on Pages.
const FOLDER = '/some-fork/';
const SPANISH_LYRIC = 'la-tarde-1kdhylm';

/** Serves the site under FOLDER; returns the requests that escaped it. */
async function serveFromFolder(page: Page): Promise<string[]> {
  const escaped: string[] = [];
  await page.route(
    (url) => url.host === new URL(test.info().project.use.baseURL!).host,
    async (route) => {
      const url = new URL(route.request().url());
      if (!url.pathname.startsWith(FOLDER)) {
        escaped.push(url.pathname);
        await route.abort();
        return;
      }
      if (isContentRequest(url)) {
        await fulfillFromFixture(route);
        return;
      }
      url.pathname = `/${url.pathname.slice(FOLDER.length)}`;
      await route.fulfill({ response: await route.fetch({ url: url.href }) });
    },
  );
  return escaped;
}

test('the site works from a folder, as on GitHub Pages', async ({ page }) => {
  const escaped = await serveFromFolder(page);

  await page.goto(FOLDER);
  await waitForLayout(page);

  await expect(page.locator('figure.scrap')).toHaveCount(10);
  expect(await page.evaluate(() => document.fonts.check('16px "Special Elite"'))).toBe(true);
  expect(escaped).toEqual([]);
});

test('scraps flip, and shared links open, when served from a folder', async ({ page }) => {
  const escaped = await serveFromFolder(page);
  await page.goto(`${FOLDER}#${SPANISH_LYRIC}`);
  await waitForLayout(page);

  await expect(page.locator(`[id="${SPANISH_LYRIC}"]`)).toHaveClass(/is-flipped/);

  await page.locator('figure.scrap').first().click();
  await expect(page).toHaveURL(new RegExp(`${FOLDER}#[a-z0-9-]+$`));
  expect(escaped).toEqual([]);
});

test('the icons and the content.json preload point inside the folder', async ({ page }) => {
  const escaped = await serveFromFolder(page);
  await page.goto(FOLDER);

  const hrefs = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="preload"]')
    .evaluateAll((links) => links.map((link) => new URL((link as HTMLLinkElement).href).pathname));

  expect(hrefs).toHaveLength(3);
  for (const href of hrefs) expect(href.startsWith(FOLDER), href).toBe(true);
  expect(escaped).toEqual([]);
});

test('the content editor works from a folder, with the site’s content and preview', async ({
  page,
}) => {
  const escaped = await serveFromFolder(page);

  await page.goto(`${FOLDER}editor/`);

  await expect(page.getByRole('status')).toHaveText("Editing the site's content.");
  await expect(
    page.frameLocator('iframe[title="Preview of the wall"]').locator('figure.scrap'),
  ).toHaveCount(10);
  expect(escaped).toEqual([]);
});
