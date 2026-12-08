import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { everyCombinationContent, openSite, waitForLayout } from './helpers';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface ScrapBoxes {
  id: string;
  /** On-screen bounds of the (rotated) paper. */
  paper: Box;
  /** On-screen bounds of the lyric's actual lines of text. */
  text: Box;
}

// Positions are rounded to a tenth of a pixel, so allow a hair of rounding.
const TOLERANCE = 0.5;

function readScrapBoxes(page: Page): Promise<ScrapBoxes[]> {
  return page.evaluate(() => {
    const toBox = (rect: DOMRect) => ({
      left: rect.left + scrollX,
      top: rect.top + scrollY,
      right: rect.right + scrollX,
      bottom: rect.bottom + scrollY,
    });
    return [...document.querySelectorAll<HTMLElement>('.scrap')].map((scrap) => {
      const range = document.createRange();
      range.selectNodeContents(scrap.querySelector('.scrap__text')!);
      const lines = [...range.getClientRects()].map(toBox);
      return {
        id: scrap.id,
        paper: toBox(scrap.querySelector('.scrap__paper')!.getBoundingClientRect()),
        text: {
          left: Math.min(...lines.map((line) => line.left)),
          top: Math.min(...lines.map((line) => line.top)),
          right: Math.max(...lines.map((line) => line.right)),
          bottom: Math.max(...lines.map((line) => line.bottom)),
        },
      };
    });
  });
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right - TOLERANCE &&
    b.left < a.right - TOLERANCE &&
    a.top < b.bottom - TOLERANCE &&
    b.top < a.bottom - TOLERANCE
  );
}

function coveredTexts(scraps: readonly ScrapBoxes[]): string[] {
  return scraps.flatMap((cover) =>
    scraps
      .filter((under) => under !== cover && overlaps(cover.paper, under.text))
      .map((under) => `${cover.id} covers ${under.id}`),
  );
}

const WIDTHS = [1440, 1024, 768, 375];
const CONTENTS = [
  { name: 'the sample content', content: undefined },
  { name: 'every paper and ink', content: everyCombinationContent() },
];

for (const { name, content } of CONTENTS) {
  for (const width of WIDTHS) {
    test(`no scrap covers another's text at ${width}px with ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openSite(page, content);

      expect(coveredTexts(await readScrapBoxes(page))).toEqual([]);
    });
  }
}

test('the wall is tall enough to hold every scrap', async ({ page }) => {
  await openSite(page, everyCombinationContent());

  const wallBottom = await page.evaluate(
    () => document.querySelector('.wall')!.getBoundingClientRect().bottom + scrollY,
  );
  for (const scrap of await readScrapBoxes(page)) {
    expect(scrap.paper.bottom).toBeLessThanOrEqual(wallBottom + TOLERANCE);
  }
});

test('the layout is identical on every visit', async ({ page }) => {
  await openSite(page);
  const firstVisit = await readScrapBoxes(page);

  await page.reload();
  await waitForLayout(page);

  expect(await readScrapBoxes(page)).toEqual(firstVisit);
});

test('the wall rearranges to fit when the window narrows', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSite(page, everyCombinationContent());
  const wide = await readScrapBoxes(page);

  await page.setViewportSize({ width: 700, height: 900 });
  await waitForLayout(page);
  const narrow = await readScrapBoxes(page);

  expect(narrow).not.toEqual(wide);
  expect(coveredTexts(narrow)).toEqual([]);
  for (const scrap of narrow) {
    expect(scrap.paper.right).toBeLessThanOrEqual(700);
  }
});

test('the wall stays put when only the window height changes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await openSite(page);
  const before = await readScrapBoxes(page);

  // Like a phone's address bar showing or hiding.
  await page.setViewportSize({ width: 390, height: 780 });
  await waitForLayout(page);

  expect(await readScrapBoxes(page)).toEqual(before);
});

test('on a 1920px screen the wall spreads across it, leaving a slim margin', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await openSite(page, everyCombinationContent());

  const { left, right } = await page.evaluate(() => {
    const papers = [...document.querySelectorAll('.scrap__paper')].map((paper) =>
      paper.getBoundingClientRect(),
    );
    return {
      left: Math.min(...papers.map((paper) => paper.left)),
      right: innerWidth - Math.max(...papers.map((paper) => paper.right)),
    };
  });

  for (const clearance of [left, right]) {
    expect(clearance).toBeGreaterThanOrEqual(24);
    expect(clearance).toBeLessThanOrEqual(100);
  }
});
