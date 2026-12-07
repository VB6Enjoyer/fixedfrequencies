import { expect, test, type Page } from '@playwright/test';
import { INK_TYPES, PAPER_TYPES } from '../src/data/style-overrides';

const FONT_FAMILIES = [
  'Caveat',
  'Homemade Apple',
  'IM Fell English',
  'Reenie Beanie',
  'Special Elite',
];

// Long lines and an unbreakable word stress wrapping in every font and paper.
const STRESS_TEXT =
  'a line that keeps going well past where a short scrap would end\n' +
  'Supercalifragilisticexpialidociousness-without-any-spaces\nshort';

/** Content with one lyric for every paper and ink combination. */
function everyCombinationContent() {
  return {
    site: { title: 'Every combination' },
    songs: PAPER_TYPES.flatMap((paper) =>
      INK_TYPES.map((ink) => ({
        title: `${paper} with ${ink}`,
        artist: 'Test',
        lyrics: [{ text: STRESS_TEXT, paper, ink }],
      })),
    ),
  };
}

async function openWithContent(page: Page, content: unknown): Promise<void> {
  await page.route('**/content/content.json', (route) => route.fulfill({ json: content }));
  await page.goto('/');
  await page.locator('.scrap').first().waitFor();
  // fonts.ready alone can resolve before the browser has even started loading a font,
  // so request each family explicitly before measuring anything.
  await page.evaluate(
    (families) => Promise.all(families.map((family) => document.fonts.load(`16px "${family}"`))),
    FONT_FAMILIES,
  );
}

test('the sample content renders as scraps without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await page.locator('.scrap').first().waitFor();

  await expect(page.locator('.scrap')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('every font loads from the site itself', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost')) externalRequests.push(request.url());
  });

  await openWithContent(page, everyCombinationContent());

  for (const family of FONT_FAMILIES) {
    expect(await page.evaluate((name) => document.fonts.check(`16px "${name}"`), family)).toBe(
      true,
    );
  }
  expect(externalRequests).toEqual([]);
});

for (const viewport of [
  { name: 'desktop', width: 1280, height: 900 },
  { name: 'phone', width: 375, height: 740 },
]) {
  test(`no paper and ink combination overflows on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openWithContent(page, everyCombinationContent());

    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.scrap')]
        .filter((scrap) => {
          const text = scrap.querySelector<HTMLElement>('.scrap__text')!;
          return text.scrollWidth > text.clientWidth + 1;
        })
        .map((scrap) => `${scrap.dataset['paper']}/${scrap.dataset['ink']}`),
    );
    expect(overflowing).toEqual([]);

    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(viewport.width);
  });
}
