import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { everyCombinationContent, openSite } from './helpers';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const SAMPLE_COVERS = [
  'covers/areia.svg',
  'covers/demo-tapes.svg',
  'covers/la-tarde.svg',
  'covers/rooms-we-left-on.svg',
  'covers/yoru-no-radio.svg',
];
const SAMPLE_STICKERS = [
  'stickers/star.svg',
  'stickers/cassette.svg',
  'stickers/moon.svg',
  'stickers/heart.svg',
  'stickers/record.svg',
];

/** Every paper and ink, each song with a cover, a dozen stickers and six photos: a crowded wall. */
function crowdedContent() {
  const content = everyCombinationContent();
  return {
    ...content,
    songs: content.songs.map((song, index) => ({
      ...song,
      cover: SAMPLE_COVERS[index % SAMPLE_COVERS.length],
    })),
    stickers: Array.from({ length: 12 }, (_, index) => ({
      src: SAMPLE_STICKERS[index % SAMPLE_STICKERS.length],
      alt: '',
    })),
    // The fixture has no photos folder, so its covers stand in as photos.
    photos: ['square', 'portrait', 'landscape', 'landscape', 'portrait', 'square'].map(
      (shape, index) => ({
        src: SAMPLE_COVERS[index % SAMPLE_COVERS.length],
        alt: '',
        caption: `photo ${index}`,
        shape,
      }),
    ),
  };
}

// Covers, photos, stickers and paper clips: everything that lies on top of paper.
const ON_TOP = '.decoration--cover, .decoration--photo, .decoration--sticker, .scrap__clip';
// Positions are rounded to a tenth of a pixel, so allow a hair of rounding.
const TOLERANCE = 0.5;

/** Lists each decoration that lies on any lyric's lines of text, its own scrap's included. */
function decorationsOnText(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ selector, tolerance }) => {
      const overlaps = (a: Box, b: Box) =>
        a.left < b.right - tolerance &&
        b.left < a.right - tolerance &&
        a.top < b.bottom - tolerance &&
        b.top < a.bottom - tolerance;
      const texts = [...document.querySelectorAll<HTMLElement>('.scrap')].map((scrap) => {
        const range = document.createRange();
        range.selectNodeContents(scrap.querySelector('.scrap__text')!);
        return { scrap, lines: [...range.getClientRects()] };
      });
      return [...document.querySelectorAll<HTMLElement>(selector)].flatMap((decoration) => {
        const box = decoration.getBoundingClientRect();
        return texts
          .filter(({ lines }) => lines.some((line) => overlaps(box, line)))
          .map(({ scrap }) => `${decoration.className} covers the text of ${scrap.id}`);
      });
    },
    { selector: ON_TOP, tolerance: TOLERANCE },
  );
}

const CONTENTS = [
  { name: 'the sample content', content: undefined },
  { name: 'a crowded wall', content: crowdedContent() },
];

for (const { name, content } of CONTENTS) {
  for (const width of [1440, 1024, 768, 375]) {
    test(`no cover, photo, sticker or paper clip lies on lyric text at ${width}px with ${name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openSite(page, content);

      expect(await page.locator(ON_TOP).count()).toBeGreaterThan(0);
      expect(await decorationsOnText(page)).toEqual([]);
    });
  }
}

for (const width of [1280, 375]) {
  test(`decorations stay inside a ${width}px window`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openSite(page, crowdedContent());

    const outside = await page.evaluate(
      (selector) =>
        [...document.querySelectorAll(selector)]
          .map((element) => ({ element, box: element.getBoundingClientRect() }))
          .filter(({ box }) => box.left < 0 || box.right > innerWidth)
          .map(({ element }) => element.className),
      `${ON_TOP}, .decoration--stain`,
    );
    expect(outside).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}

test('the sample covers and stickers load from the site itself', async ({ page }) => {
  const imageHosts = new Set<string>();
  page.on('request', (request) => {
    if (request.resourceType() === 'image') imageHosts.add(new URL(request.url()).host);
  });
  await openSite(page);

  const images = page.locator('.decoration img');
  const count = await images.count();
  expect(count).toBe(10); // 5 covers and 5 stickers in content.json
  for (let index = 0; index < count; index++) {
    const image = images.nth(index);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
  }
  expect([...imageHosts]).toEqual([new URL(page.url()).host]);
});

test('decorations let clicks through to the paper underneath', async ({ page }) => {
  await openSite(page);

  const hits = await page.evaluate(() =>
    [...document.querySelectorAll('.decoration')].map((decoration) => {
      decoration.scrollIntoView({ block: 'center' });
      const box = decoration.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return Boolean(hit && decoration.contains(hit));
    }),
  );
  expect(hits.length).toBeGreaterThan(0);
  expect(hits.filter(Boolean)).toEqual([]);
});

test('coffee rings stay put on the desk as the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await openSite(page, crowdedContent());
  const stainOnDesk = () =>
    page.evaluate(() => {
      const stain = document.querySelector('.decoration--stain')!.getBoundingClientRect();
      const desk = document.querySelector('.desk')!.getBoundingClientRect();
      return { offset: stain.top - desk.top, deskHeight: desk.height };
    });

  const before = await stainOnDesk();
  await page.evaluate(() => scrollTo(0, 600));
  const after = await stainOnDesk();

  expect(after.offset).toBeCloseTo(before.offset, 0);
  expect(after.deskHeight).toBeGreaterThanOrEqual(
    await page.evaluate(() => document.documentElement.scrollHeight),
  );
});

test('photos show as instant prints in the shape asked for, with their caption', async ({
  page,
}) => {
  await openSite(page, crowdedContent());

  const prints = await page.locator('.decoration--photo').evaluateAll((photos) =>
    photos.map((photo) => {
      const print = photo.querySelector('.decoration__photo')!;
      return {
        shape: (photo as HTMLElement).dataset['shape'],
        ratio: print.clientWidth / print.clientHeight,
        caption: photo.querySelector('.decoration__caption')!.textContent,
      };
    }),
  );

  const ratioOf = { square: 1, portrait: 3 / 4, landscape: 4 / 3 };
  expect(prints).toHaveLength(6);
  for (const { shape, ratio, caption } of prints) {
    expect(ratio).toBeCloseTo(ratioOf[shape as keyof typeof ratioOf], 1);
    expect(caption).toMatch(/^photo \d$/);
  }
});

test('a cover linked from another site shows, without telling that site who is looking', async ({
  page,
}) => {
  const coverUrl = 'https://covers.example.test/release/abc/front-500';
  const referrers: (string | undefined)[] = [];
  await page.route(coverUrl, async (route) => {
    referrers.push((await route.request().headerValue('referer')) ?? undefined);
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>',
    });
  });
  const content = everyCombinationContent();
  content.songs[0] = { ...content.songs[0]!, cover: coverUrl } as (typeof content.songs)[number];

  await openSite(page, content);
  const cover = page.locator('.decoration--cover img').first();
  await cover.scrollIntoViewIfNeeded();

  await expect
    .poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  expect(referrers).toEqual([undefined]);
});
