import { expect, SHIPPED_SITE, test } from './test';
import { waitForLayout } from './helpers';

test('the site title shows before any script runs', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto('/');

  // Written into index.html at build time, so it's the site's own title, not the fixture's.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SHIPPED_SITE.title);
  await expect(page).toHaveTitle(SHIPPED_SITE.title);
  await context.close();
});

test('content.json is downloaded once, early, and reused by the page', async ({ page }) => {
  const contentRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/content/content.json')) contentRequests.push(request.url());
  });

  await page.goto('/');
  await waitForLayout(page);

  expect(contentRequests).toHaveLength(1);
  await expect(page.locator('figure.scrap')).toHaveCount(10);
});

test('the early title is replaced by the same heading, not doubled', async ({ page }) => {
  await page.goto('/');
  await waitForLayout(page);

  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
});
