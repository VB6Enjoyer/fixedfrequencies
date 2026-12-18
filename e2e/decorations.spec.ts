import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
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

test('coffee rings let clicks through to the paper underneath', async ({ page }) => {
  await openSite(page);

  const hits = await page.evaluate(() =>
    [...document.querySelectorAll('.decoration:not([data-closeup])')].map((decoration) => {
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

test.describe('a closer look', () => {
  test('clicking a cover holds it up in the middle of the window, and Escape puts it back', async ({
    page,
  }) => {
    await openSite(page);
    const cover = page.locator('.decoration--cover').first();
    await cover.scrollIntoViewIfNeeded();
    const onWall = (await cover.boundingBox())!;

    await cover.click();

    const dialog = page.getByRole('dialog', { name: /^A closer look at the cover of / });
    await expect(dialog).toBeVisible();
    const held = dialog.locator('.closeup__copy');
    await expect
      .poll(async () => (await held.boundingBox())!.width)
      .toBeGreaterThan(onWall.width * 2);
    await expect(cover).toHaveClass(/is-picked-up/);

    await page.keyboard.press('Escape');

    await expect(page.locator('dialog')).toHaveCount(0);
    await expect(cover).not.toHaveClass(/is-picked-up/);
    await expect(cover).toBeFocused();
  });

  test('the keyboard can pick up a photo, and clicking anywhere puts it back', async ({ page }) => {
    await openSite(page, {
      ...everyCombinationContent(),
      photos: [{ src: 'covers/rooms-we-left-on.svg', alt: 'A television', caption: 'home' }],
    });
    const photo = page.locator('.decoration--photo');
    await photo.scrollIntoViewIfNeeded();

    await photo.focus();
    await page.keyboard.press('Enter');

    const dialog = page.getByRole('dialog', { name: 'A closer look at the photo: A television' });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('button', { name: 'Put it back' })).toBeFocused();

    await page.mouse.click(10, 10);
    await expect(dialog).toHaveCount(0);
  });

  test('a photo isn’t blown up past its own size', async ({ page }) => {
    // A plain 200 × 200 PNG.
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAMgAAADICAIAAAAiOjnJAAABeElEQVR42u3SMQ0AAAgEsZeCFKQhHRMMDE2q4HKZLjgXCTAWxsJYYCyMhbHAWBgLY4GxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC4yFsTAWGAtjYSwwFsbCWGAsjIWxwFgYC2OBsTAWxgJjYSyMBcbCWBgLjIWxMBYYC2NhLDAWxsJYYCyMhbHAWBgLY4GxMBbGAmNhLIyFsVTAWBgLY4GxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbEwFsYCY2EsjAXGwlgYC4yFsTAWGAtjYSwwFsbCWGAsjIWxwFgYC2OBsTAWxgJjYSyMBcbCWBgLjIWxMBYYC2NhLDAWxsJYYCyMhbHAWBgLY4GxMBbGAmNhLIwFxsJYGAtjqYCxMBbGAmNhLIwFxsJYGAuMhbEwFhgLY2EsMBbGwlhgLIyFscBYGAtjgbH4ZgFsNr/5ANrFDAAAAABJRU5ErkJggg==',
      'base64',
    );
    await page.route('**/content/photos/tiny.png', (route) =>
      route.fulfill({ contentType: 'image/png', body: tinyPng }),
    );
    await openSite(page, {
      ...everyCombinationContent(),
      photos: [{ src: 'photos/tiny.png', alt: 'Tiny' }],
    });
    const photo = page.locator('.decoration--photo');
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => photo.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBe(200);

    await photo.click();

    const picture = page.locator('.closeup__copy img');
    await expect(picture).toBeVisible();
    await page.waitForTimeout(600);
    const width = (await picture.boundingBox())!.width;
    expect(width).toBeLessThanOrEqual(201);
  });

  test('a cover from Cover Art Archive loads small on the wall and large when held up', async ({
    page,
  }) => {
    const front =
      'https://coverartarchive.org/release-group/22a3818f-c9f4-3599-979c-8dfb4d0a9071/front';
    const requested: string[] = [];
    await page.route('https://coverartarchive.org/**', async (route) => {
      requested.push(route.request().url());
      const cover = readFileSync('e2e/fixtures/content/covers/areia.svg');
      await route.fulfill({ contentType: 'image/svg+xml', body: cover });
    });
    const content = everyCombinationContent();
    content.songs[0] = { ...content.songs[0]!, cover: front } as (typeof content.songs)[number];
    await openSite(page, content);
    const cover = page.locator('.decoration--cover');
    await cover.scrollIntoViewIfNeeded();
    await expect.poll(() => requested).toEqual([`${front}-500`]);

    await cover.click();

    await expect(page.locator('.closeup__copy img')).toHaveAttribute('src', `${front}-1200`);
    await expect.poll(() => requested).toEqual([`${front}-500`, `${front}-1200`]);
  });

  test('with reduced motion, the close-up fades in and out instead', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openSite(page);
    const cover = page.locator('.decoration--cover').first();
    await cover.scrollIntoViewIfNeeded();

    await cover.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const lifted = await page
      .locator('.closeup__copy')
      .evaluate((copy) => copy.getAnimations().length);
    await page.keyboard.press('Escape');

    expect(lifted).toBe(0);
    await expect(page.locator('dialog')).toHaveCount(0);
  });

  test('the close-up has no accessibility problems', async ({ page }) => {
    await openSite(page);
    const cover = page.locator('.decoration--cover').first();
    await cover.scrollIntoViewIfNeeded();
    await cover.click();
    await expect(page.getByRole('dialog')).toBeVisible();

    const results = await new AxeBuilder({ page }).include('dialog').analyze();

    expect(results.violations).toEqual([]);
  });
});
