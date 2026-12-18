import { readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import type { Download, Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { expect, FIXTURE_SITE, test } from './test';

const FIXTURE_FILE = path.resolve(import.meta.dirname, 'fixtures/content/content.json');
const COVER_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="teal"/></svg>';

async function openEditor(page: Page): Promise<void> {
  await page.goto('/editor/');
  await expect(page.getByRole('status')).toHaveText("Editing the site's content.");
}

function preview(page: Page) {
  return page.frameLocator('iframe[title="Preview of the wall"]');
}

function control(page: Page, key: string) {
  return page.locator(`[data-key="${key}"]`);
}

async function openSong(page: Page, index: number): Promise<void> {
  await page.locator('details.item--song').nth(index).locator('summary').click();
}

async function download(page: Page): Promise<Download> {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download' }).click(),
  ]);
  return file;
}

function readDownload(file: Download): Promise<Buffer> {
  return file.path().then((filePath) => readFileSync(filePath));
}

test('the editor opens with the site’s content, shown on the preview', async ({ page }) => {
  await openEditor(page);

  await expect(control(page, 'site.title')).toHaveValue(FIXTURE_SITE.title);
  await expect(page.locator('details.item--song')).toHaveCount(8);
  await expect(preview(page).locator('.site-title')).toHaveText(FIXTURE_SITE.title);
  await expect(page.getByRole('heading', { name: 'No problems' })).toBeVisible();
});

test('the editor page keeps its own title, without the wall’s tags', async ({ page }) => {
  await openEditor(page);

  await expect(page).toHaveTitle('Content editor');
  await expect(page.locator('meta[name="description"]')).toHaveCount(0);
});

test('changing a lyric’s words changes it on the preview', async ({ page }) => {
  await openEditor(page);
  await openSong(page, 0);

  await control(page, 'songs.0.lyrics.0.text').fill('a brand new line\nand another');

  await expect(preview(page).getByText('a brand new line')).toBeVisible();
});

test('problems are listed in the wall’s own words, and the preview waits until they’re fixed', async ({
  page,
}) => {
  await openEditor(page);

  await control(page, 'site.title').fill('');

  await expect(page.locator('.problems li')).toHaveText([
    'Site settings › "title": must not be empty',
  ]);
  await expect(preview(page).locator('.site-title')).toHaveText(FIXTURE_SITE.title);

  await control(page, 'site.title').fill('my wall');

  await expect(page.getByRole('heading', { name: 'No problems' })).toBeVisible();
  await expect(preview(page).locator('.site-title')).toHaveText('my wall');
});

test('a hidden lyric leaves the preview but stays in the downloaded file', async ({ page }) => {
  await openEditor(page);
  await openSong(page, 0);
  const words = (await control(page, 'songs.0.lyrics.0.text').inputValue()).split('\n')[0]!;
  await expect(preview(page).getByText(words)).toBeVisible();

  await control(page, 'songs.0.lyrics.0.hidden').check();

  await expect(preview(page).getByText(words)).toHaveCount(0);
  const content = JSON.parse((await readDownload(await download(page))).toString()) as {
    songs: { lyrics: { hidden?: boolean }[] }[];
  };
  expect(content.songs[0]!.lyrics[0]!.hidden).toBe(true);
});

test('the drop-in is off unless ticked, and ticking it saves it to the file', async ({ page }) => {
  await openEditor(page);
  const dropIn = control(page, 'site.dropIn');
  await expect(dropIn).not.toBeChecked();

  await dropIn.check();

  const content = JSON.parse((await readDownload(await download(page))).toString()) as {
    site: { dropIn?: boolean };
  };
  expect(content.site.dropIn).toBe(true);
});

test('a new song with a lyric goes up on the preview', async ({ page }) => {
  await openEditor(page);

  await page.getByRole('button', { name: 'Add a song' }).click();

  await expect(control(page, 'songs.8.title')).toBeFocused();
  await control(page, 'songs.8.title').fill('Brand New');
  await control(page, 'songs.8.artist').fill('Someone');
  await control(page, 'songs.8.lyrics.0.text').fill('words nobody has heard');
  await expect(preview(page).getByText('words nobody has heard')).toBeVisible();
});

function songTitles(page: Page) {
  return page.locator('details.item--song > summary').allTextContents();
}

async function dragBy(page: Page, handle: ReturnType<Page['locator']>, distance: number) {
  await handle.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const box = (await handle.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) await page.mouse.move(x, y + (distance * step) / 10);
  await page.mouse.up();
}

test('songs are numbered, and dragging one by its handle moves it', async ({ page }) => {
  await openEditor(page);
  const [first, second, third] = await songTitles(page);
  expect(first).toMatch(/^1\. /);
  const rowHeight =
    (await page.locator('.item-row').nth(1).boundingBox())!.y -
    (await page.locator('.item-row').nth(0).boundingBox())!.y;

  // A little past the third song's middle, so it lands after it.
  await dragBy(page, control(page, 'songs.0.handle'), rowHeight * 2 + 10);

  const titles = await songTitles(page);
  expect(titles.slice(0, 3).map((title) => title.replace(/^\d+\. /, ''))).toEqual(
    [second, third, first].map((title) => title!.replace(/^\d+\. /, '')),
  );
  await expect(control(page, 'songs.2.handle')).toBeFocused();
});

test('the arrow keys move a song by its handle, and its position can be typed', async ({
  page,
}) => {
  await openEditor(page);
  const [first] = await songTitles(page);
  const title = first!.replace(/^\d+\. /, '');

  await control(page, 'songs.0.handle').focus();
  await page.keyboard.press('ArrowDown');

  await expect(page.locator('details.item--song > summary').nth(1)).toHaveText(`2. ${title}`);
  await expect(control(page, 'songs.1.handle')).toBeFocused();

  await openSong(page, 1);
  await control(page, 'songs.1.position').fill('5');
  await control(page, 'songs.1.position').press('Enter');
  await expect(page.locator('details.item--song > summary').nth(4)).toHaveText(`5. ${title}`);
});

test('dragging a lyric moves it within its song, leaving the songs as they were', async ({
  page,
}) => {
  await openEditor(page);
  await openSong(page, 0);
  await page.getByRole('button', { name: 'Add a lyric' }).first().click();
  await control(page, 'songs.0.lyrics.1.text').fill('the second lyric');
  const songsBefore = await songTitles(page);
  const lyricHeight = (await page.locator('.item--lyric').nth(0).boundingBox())!.height;

  await dragBy(page, control(page, 'songs.0.lyrics.1.handle'), -lyricHeight - 10);

  await expect(control(page, 'songs.0.lyrics.0.text')).toHaveValue('the second lyric');
  expect(await songTitles(page)).toEqual(songsBefore);
});

test('duplicating a song adds a copy after it, titled as a copy, with no problems', async ({
  page,
}) => {
  await openEditor(page);
  const count = await page.locator('details.item--song').count();
  await openSong(page, 0);
  const title = await control(page, 'songs.0.title').inputValue();

  await page.getByRole('button', { name: 'Duplicate song 1' }).click();

  await expect(page.locator('details.item--song')).toHaveCount(count + 1);
  await expect(control(page, 'songs.1.title')).toHaveValue(`${title} (copy)`);
  await expect(control(page, 'songs.1.title')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'No problems' })).toBeVisible();
});

test('duplicating a sticker adds a copy of it after it', async ({ page }) => {
  await openEditor(page);
  const count = await page.locator('[data-key$=".src"][data-key^="stickers."]').count();
  const src = await control(page, 'stickers.0.src').inputValue();

  await page.getByRole('button', { name: 'Duplicate sticker 1' }).click();

  await expect(page.locator('[data-key$=".src"][data-key^="stickers."]')).toHaveCount(count + 1);
  await expect(control(page, 'stickers.1.src')).toHaveValue(src);
});

test('removing a song asks first, and keeps it when the answer is no', async ({ page }) => {
  await openEditor(page);
  await openSong(page, 0);
  page.once('dialog', (dialog) => {
    expect(dialog.message()).toBe('Remove "Kitchen Static" and its lyrics?');
    void dialog.dismiss();
  });

  await page.getByRole('button', { name: 'Remove song 1' }).click();

  await expect(page.locator('details.item--song')).toHaveCount(8);
});

test('downloading unchanged content gives back the same content.json', async ({ page }) => {
  await openEditor(page);

  const file = await download(page);

  expect(file.suggestedFilename()).toBe('content.json');
  expect(JSON.parse((await readDownload(file)).toString('utf8'))).toEqual(
    JSON.parse(readFileSync(FIXTURE_FILE, 'utf8')),
  );
});

test('choosing a cover style shows the cover that way on the preview, and saves it', async ({
  page,
}) => {
  await openEditor(page);
  await openSong(page, 0);

  for (const style of ['magazine-cutout', 'instant-photo']) {
    await control(page, 'songs.0.coverStyle').selectOption(style);
    await expect(preview(page).locator('.decoration--cover').first()).toHaveAttribute(
      'data-kind',
      style,
    );
  }

  const content = JSON.parse((await readDownload(await download(page))).toString()) as {
    songs: { coverStyle?: string }[];
  };
  expect(content.songs[0]!.coverStyle).toBe('instant-photo');
});

test('a picked cover shows on the preview and downloads with the content, zipped', async ({
  page,
}) => {
  await openEditor(page);
  await openSong(page, 0);

  await control(page, 'songs.0.cover.file').setInputFiles({
    name: 'My Cover.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(COVER_SVG),
  });

  await expect(control(page, 'songs.0.cover')).toHaveValue('covers/my-cover.svg');
  await expect(preview(page).locator('.decoration--cover img[src^="blob:"]')).toHaveCount(1);

  const file = await download(page);
  const files = unzipSync(new Uint8Array(await readDownload(file)));
  const content = JSON.parse(strFromU8(files['content.json']!)) as {
    songs: { cover?: string }[];
  };

  expect(file.suggestedFilename()).toBe('content.zip');
  expect(content.songs[0]!.cover).toBe('covers/my-cover.svg');
  expect(strFromU8(files['covers/my-cover.svg']!)).toBe(COVER_SVG);
});

test('a pasted cover link shows on the thumbnail and preview, without telling that site who is looking', async ({
  page,
}) => {
  const coverUrl = 'https://covers.example.test/release/abc/front-500';
  const referrers: (string | undefined)[] = [];
  await page.route(coverUrl, async (route) => {
    referrers.push((await route.request().headerValue('referer')) ?? undefined);
    await route.fulfill({ contentType: 'image/svg+xml', body: COVER_SVG });
  });
  await openEditor(page);
  await openSong(page, 0);

  await control(page, 'songs.0.cover').fill(coverUrl);

  await expect(page.locator('.image-field__thumbnail').first()).toHaveJSProperty('complete', true);
  await expect(preview(page).locator(`.decoration--cover img[src="${coverUrl}"]`)).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'No problems' })).toBeVisible();
  expect(referrers.length).toBeGreaterThan(0);
  expect(referrers.every((referrer) => referrer === undefined)).toBe(true);
});

test('a content.json from the computer can be opened and edited', async ({ page }) => {
  await openEditor(page);
  const mine = {
    site: { title: 'From my computer' },
    songs: [{ title: 'Mine', artist: 'Me', lyrics: [{ text: 'my own words' }] }],
  };

  await control(page, 'open-file.file').setInputFiles({
    name: 'mine.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(mine)),
  });

  await expect(page.getByRole('status')).toHaveText('Editing mine.json.');
  await expect(control(page, 'site.title')).toHaveValue('From my computer');
  await expect(preview(page).getByText('my own words')).toBeVisible();
});

test('a file that isn’t JSON is reported, and the content being edited stays', async ({ page }) => {
  await openEditor(page);

  await control(page, 'open-file.file').setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ "site": '),
  });

  await expect(page.getByRole('status')).toContainText("broken.json isn't valid JSON");
  await expect(control(page, 'site.title')).toHaveValue(FIXTURE_SITE.title);
});

test('starting over asks before throwing away changes', async ({ page }) => {
  await openEditor(page);
  await control(page, 'site.title').fill('changed');
  page.once('dialog', (dialog) => void dialog.dismiss());

  await page.getByRole('button', { name: 'Start a new file' }).click();

  await expect(control(page, 'site.title')).toHaveValue('changed');
});

test('the editor has no accessibility problems', async ({ page }) => {
  await openEditor(page);
  await openSong(page, 0);

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});

const KEPT_NOTE = 'Your changes are kept in this browser until you download them.';

test('changes are kept when the page is closed, and offered back next time', async ({ page }) => {
  await openEditor(page);
  await control(page, 'site.title').fill('kept title');
  await expect(page.getByText(KEPT_NOTE)).toBeVisible();

  await page.reload();

  await expect(
    page.getByRole('heading', { name: 'You have changes you haven’t downloaded' }),
  ).toBeVisible();
  await expect(page.getByText("while editing the site's content")).toBeVisible();
  await expect(page.getByRole('button', { name: 'Restore them' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Download' })).toBeDisabled();

  await page.getByRole('button', { name: 'Restore them' }).click();

  await expect(control(page, 'site.title')).toHaveValue('kept title');
  await expect(preview(page).locator('.site-title')).toHaveText('kept title');
  await expect(page.getByRole('status')).toHaveText("Restored your changes to the site's content.");
});

test('a picked picture is kept with the changes', async ({ page }) => {
  await openEditor(page);
  await openSong(page, 0);
  await control(page, 'songs.0.cover.file').setInputFiles({
    name: 'My Cover.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(COVER_SVG),
  });
  await expect(page.getByText(KEPT_NOTE)).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Restore them' }).click();
  await openSong(page, 0);

  await expect(control(page, 'songs.0.cover')).toHaveValue('covers/my-cover.svg');
  await expect(preview(page).locator('.decoration--cover img[src^="blob:"]')).toHaveCount(1);
  const files = unzipSync(new Uint8Array(await readDownload(await download(page))));
  expect(strFromU8(files['covers/my-cover.svg']!)).toBe(COVER_SVG);
});

test('discarded changes are gone, and not offered again', async ({ page }) => {
  await openEditor(page);
  await control(page, 'site.title').fill('throw this away');
  await expect(page.getByText(KEPT_NOTE)).toBeVisible();
  await page.reload();

  await page.getByRole('button', { name: 'Discard them' }).click();

  await expect(page.getByRole('status')).toHaveText("Editing the site's content.");
  await expect(control(page, 'site.title')).toHaveValue(FIXTURE_SITE.title);
  await page.reload();
  await expect(page.getByRole('status')).toHaveText("Editing the site's content.");
});

test('downloaded changes are no longer offered back', async ({ page }) => {
  await openEditor(page);
  await control(page, 'site.title').fill('downloaded title');
  await expect(page.getByText(KEPT_NOTE)).toBeVisible();

  await download(page);
  await expect(page.getByRole('status')).toContainText('Downloaded content.json');
  await page.reload();

  await expect(page.getByRole('status')).toHaveText("Editing the site's content.");
  await expect(control(page, 'site.title')).toHaveValue(FIXTURE_SITE.title);
});

test('the offer to restore changes has no accessibility problems', async ({ page }) => {
  await openEditor(page);
  await control(page, 'site.title').fill('kept title');
  await expect(page.getByText(KEPT_NOTE)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Restore them' })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();

  expect(results.violations).toEqual([]);
});

test('when the browser won’t keep changes, the editor says so and still works', async ({
  page,
}) => {
  // As in a private window that refuses the page any storage.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', {
      get() {
        throw new Error('storage is turned off');
      },
    });
  });

  await openEditor(page);

  await expect(page.getByText("Your changes can't be kept in this browser")).toBeVisible();
  await control(page, 'site.title').fill('still editable');
  await expect(preview(page).locator('.site-title')).toHaveText('still editable');
});
