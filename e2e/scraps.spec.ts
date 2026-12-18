import { expect, test } from './test';
import { everyCombinationContent, FONT_FAMILIES, openSite } from './helpers';

test('the sample content renders as scraps without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await openSite(page);

  await expect(page.locator('figure.scrap')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('every font loads from the site itself', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost')) externalRequests.push(request.url());
  });

  await openSite(page, everyCombinationContent());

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
    await openSite(page, everyCombinationContent());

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

    // The wall clips sideways overflow, so also check nothing visible is cut off.
    const offScreen = await page.evaluate(
      (width) =>
        [...document.querySelectorAll<HTMLElement>('.scrap__paper, .scrap__tape')]
          .filter((part) => {
            const rect = part.getBoundingClientRect();
            return rect.left < 0 || rect.right > width;
          })
          .map((part) => `${part.className} of ${part.closest('.scrap')!.id}`),
      viewport.width,
    );
    expect(offScreen).toEqual([]);
  });
}

test('a shuffled site shows every lyric, with each song’s lyrics side by side', async ({
  page,
}) => {
  const songs = ['A', 'B', 'C', 'D'].map((title) => ({
    title,
    artist: 'Test',
    lyrics: [{ text: `${title} first` }, { text: `${title} second` }],
  }));
  await openSite(page, { site: { title: 'Shuffled', shuffle: true }, songs });

  const texts = await page.locator('figure.scrap blockquote').allTextContents();

  expect([...texts].sort()).toEqual(songs.flatMap(({ lyrics }) => lyrics.map(({ text }) => text)));
  for (let index = 0; index < texts.length; index += 2) {
    const [first, second] = [texts[index]!, texts[index + 1]!];
    expect(first.endsWith('first') && second === first.replace('first', 'second')).toBe(true);
  }
});

test('every scrap’s paper gets a crumpled texture drawn once in the browser', async ({ page }) => {
  await openSite(page);
  const papers = page.locator('.scrap__paper');

  await expect
    .poll(() =>
      papers.evaluateAll((elements) =>
        elements.every((paper) => getComputedStyle(paper).backgroundImage.startsWith('url("blob:')),
      ),
    )
    .toBe(true);
  const textures = await papers.evaluateAll(
    (elements) => new Set(elements.map((paper) => getComputedStyle(paper).backgroundImage)).size,
  );
  expect(textures).toBeGreaterThan(1);
});
