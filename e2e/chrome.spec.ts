import { SITE_DEFAULTS } from '../src/data/site-defaults';
import { openSite } from './helpers';
import { expect, FIXTURE_SITE, SHIPPED_SITE, test } from './test';

test('the footer’s "Make your own" link points to the repository in content.json', async ({
  page,
}) => {
  await openSite(page);

  const link = page.getByRole('link', { name: 'Make your own' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', FIXTURE_SITE.repository);
});

test('the about note comes first and stays put when clicked', async ({ page }) => {
  await openSite(page);
  const about = page.getByRole('region', { name: 'About this wall' });

  await expect(about).toContainText(FIXTURE_SITE.description);
  await expect(about).toContainText('All lyrics belong to their artists and songwriters.');
  await about.click();

  await expect(page.locator('.scrap.is-flipped')).toHaveCount(0);
  expect(await page.evaluate(() => document.querySelector('.wall')!.firstElementChild!.id)).toBe(
    'about',
  );
});

// The build writes these tags from the site's own content.json, not the test fixture.
test('the page describes itself for search engines and link previews', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    SHIPPED_SITE.description?.trim() ?? SITE_DEFAULTS.description,
  );
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    SHIPPED_SITE.title,
  );
});

test('the icons, and the preview picture when the page names one, are served', async ({
  page,
  request,
}) => {
  await page.goto('/');
  const iconHrefs = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(iconHrefs).toHaveLength(2);
  const files: [string, string][] = [
    [iconHrefs[0]!, 'image/svg+xml'],
    [iconHrefs[1]!, 'image/png'],
  ];
  // The tag holds the published address; check the same file on the local build.
  if ((await page.locator('meta[property="og:image"]').count()) > 0) {
    files.push([new URL('social-preview.jpg', page.url()).href, 'image/jpeg']);
  }

  for (const [href, type] of files) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    expect(response.headers()['content-type'], href).toContain(type);
  }
});
