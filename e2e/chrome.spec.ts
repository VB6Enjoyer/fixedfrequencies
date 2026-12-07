import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openSite } from './helpers';

const SAMPLE_SITE = (
  JSON.parse(readFileSync('public/content/content.json', 'utf8')) as {
    site: { description: string; repository: string };
  }
).site;

test('the footer’s "Make your own" link points to the repository in content.json', async ({
  page,
}) => {
  await openSite(page);

  const link = page.getByRole('link', { name: 'Make your own' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', SAMPLE_SITE.repository);
});

test('the about note comes first and stays put when clicked', async ({ page }) => {
  await openSite(page);
  const about = page.getByRole('region', { name: 'About this wall' });

  await expect(about).toContainText(SAMPLE_SITE.description);
  await expect(about).toContainText('All lyrics belong to their artists and songwriters.');
  await about.click();

  await expect(page.locator('.scrap.is-flipped')).toHaveCount(0);
  expect(await page.evaluate(() => document.querySelector('.wall')!.firstElementChild!.id)).toBe(
    'about',
  );
});

test('the page describes itself for search engines and link previews', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    SAMPLE_SITE.description,
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'fixedfrequencies',
  );
});

test('the icons and the preview picture are served', async ({ page, request }) => {
  await page.goto('/');
  const iconHrefs = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(iconHrefs).toHaveLength(2);

  for (const [href, type] of [
    [iconHrefs[0]!, 'image/svg+xml'],
    [iconHrefs[1]!, 'image/png'],
    [new URL('social-preview.jpg', page.url()).href, 'image/jpeg'],
  ] as const) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    expect(response.headers()['content-type'], href).toContain(type);
  }
});
