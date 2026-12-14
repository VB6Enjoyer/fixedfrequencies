import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { openSite, waitForLayout } from './helpers';

const SPANISH_LYRIC = '#la-tarde-1kdhylm';

function flipButton(page: Page, scrap: string) {
  return page.locator(`${scrap} .scrap__flip`);
}

test('clicking a scrap turns it over to show the song, and the address follows', async ({
  page,
}) => {
  await openSite(page);

  await page.locator(SPANISH_LYRIC).click();

  await expect(page.locator(SPANISH_LYRIC)).toHaveClass(/is-flipped/);
  await expect(flipButton(page, SPANISH_LYRIC)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(`${SPANISH_LYRIC} .scrap__song-title`)).toHaveText('La tarde');
  await expect(page.locator(`${SPANISH_LYRIC} .scrap__translation-text`)).toContainText(
    'Stay a little longer',
  );
  expect(new URL(page.url()).hash).toBe(SPANISH_LYRIC);
});

// Firefox draws a scrap flat, with its back mirrored over the front, when anything on the
// paper is blended with what's under it: the 3D turn needs every face drawn on its own.
// These tests run in Chromium, which turns it either way, so check for blending directly.
test('nothing on a scrap is blended with the paper, so Firefox can turn it over', async ({
  page,
}) => {
  await openSite(page);

  const blended = await page
    .locator('.scrap__inner *')
    .evaluateAll((elements) =>
      elements
        .filter((element) => getComputedStyle(element).mixBlendMode !== 'normal')
        .map((element) => element.className),
    );

  expect(blended).toEqual([]);
});

test('the keyboard can flip a scrap, reach its links and turn it back', async ({ page }) => {
  await openSite(page);
  const button = flipButton(page, SPANISH_LYRIC);

  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(SPANISH_LYRIC)).toHaveClass(/is-flipped/);

  await page.keyboard.press('Tab');
  await expect(page.locator(`${SPANISH_LYRIC} a`).first()).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.locator(SPANISH_LYRIC)).not.toHaveClass(/is-flipped/);
  await expect(button).toBeFocused();
  expect(new URL(page.url()).hash).toBe('');
});

test('the focus outline goes around the back of a flipped scrap, which can be taller', async ({
  page,
}) => {
  await openSite(page);
  const button = flipButton(page, SPANISH_LYRIC);

  await button.focus();
  await page.keyboard.press('Enter');

  const outlines = await page.locator(SPANISH_LYRIC).evaluate((scrap) => {
    const outlineOf = (selector: string) =>
      getComputedStyle(scrap.querySelector(selector) as Element).outlineStyle;
    return { button: outlineOf('.scrap__flip'), back: outlineOf('.scrap__face--back') };
  });
  expect(outlines).toEqual({ button: 'none', back: 'dashed' });
});

test('Space flips a scrap too', async ({ page }) => {
  await openSite(page);

  await flipButton(page, SPANISH_LYRIC).focus();
  await page.keyboard.press('Space');

  await expect(page.locator(SPANISH_LYRIC)).toHaveClass(/is-flipped/);
});

test('links on the back of an unflipped scrap are skipped by Tab', async ({ page }) => {
  await openSite(page);
  const buttons = page.locator('.scrap__flip');

  await buttons.nth(0).focus();
  await page.keyboard.press('Tab');

  // Next comes the scrap's cover, if it has one, then the next scrap: never its own links.
  const focused = page.locator(':focus');
  await expect(focused).toHaveCount(1);
  expect(await focused.evaluate((element) => element.closest('.scrap__face--back'))).toBeNull();
  expect(await focused.evaluate((element) => element.matches('.scrap__flip, [data-closeup]'))).toBe(
    true,
  );
});

test('opening a shared address scrolls to that scrap and turns it over', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const lastLyric = '#lyric-0l903zt';

  await page.goto(`/${lastLyric}`);
  await waitForLayout(page);

  await expect(page.locator(lastLyric)).toHaveClass(/is-flipped/);
  await expect(page.locator(lastLyric)).toBeInViewport();
});

test('selecting lyric text with the mouse does not flip the scrap', async ({ page }) => {
  await openSite(page);
  const line = page.locator(`${SPANISH_LYRIC} .scrap__line`).first();
  const box = (await line.boundingBox())!;

  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();

  expect(await page.evaluate(() => window.getSelection()?.toString())).not.toBe('');
  await expect(page.locator(SPANISH_LYRIC)).not.toHaveClass(/is-flipped/);
});

test('hovering a scrap pencils its song into the margin', async ({ page }) => {
  await openSite(page);
  const peek = page.locator(`${SPANISH_LYRIC} .scrap__peek`);

  await page.locator(SPANISH_LYRIC).hover();

  await expect(peek).toHaveCSS('opacity', '0.9');
});

test('with reduced motion, the scrap cross-fades instead of turning over', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSite(page);

  await page.locator(SPANISH_LYRIC).click();

  await expect(page.locator(`${SPANISH_LYRIC} .scrap__inner`)).toHaveCSS('transform', 'none');
  await expect(page.locator(`${SPANISH_LYRIC} .scrap__face--back`)).toHaveCSS('opacity', '1');
  await expect(page.locator(`${SPANISH_LYRIC} .scrap__face--front`)).toHaveCSS('opacity', '0');
});

// The first lyric scrap held on with tape (not a paper clip or nothing).
const TAPED_SCRAP = 'figure.scrap:has(.scrap__tape) >> nth=0';

/** Resolves once the first taped scrap's tape is off (`gone`) or fully back on (`stuck`). */
function tapeOpacity(page: Page, check: 'gone' | 'stuck') {
  return page.waitForFunction(
    (check) => {
      const tape = document.querySelector('figure.scrap .scrap__tape')!;
      const opacity = Number(getComputedStyle(tape).opacity);
      return check === 'gone' ? opacity < 0.1 : opacity === 1;
    },
    check,
    { polling: 'raf', timeout: 3000 },
  );
}

test('the tape comes off while a scrap turns and goes back on afterwards', async ({ page }) => {
  await openSite(page);
  const scrap = page.locator(TAPED_SCRAP);

  await scrap.click();
  await tapeOpacity(page, 'gone');
  await tapeOpacity(page, 'stuck');

  await scrap.click();
  await tapeOpacity(page, 'gone');
  await tapeOpacity(page, 'stuck');
});

test('with reduced motion, the tape stays on while a scrap turns', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSite(page);
  const tape = page.locator(TAPED_SCRAP).locator('.scrap__tape').first();

  await page.locator(TAPED_SCRAP).click();

  await expect(tape).toHaveCSS('animation-name', 'none');
  await expect(tape).toHaveCSS('opacity', '1');
});

test('the page has no automatically detectable accessibility problems', async ({ page }) => {
  await openSite(page);
  const front = await new AxeBuilder({ page }).analyze();
  expect(front.violations.map((violation) => violation.id)).toEqual([]);

  await page.locator(SPANISH_LYRIC).click();
  const flipped = await new AxeBuilder({ page }).analyze();
  expect(flipped.violations.map((violation) => violation.id)).toEqual([]);
});

test.describe('the tag filter', () => {
  const content = {
    site: { title: 'Tagged', tagFilter: true },
    songs: [
      {
        title: 'Song',
        artist: 'Test',
        lyrics: [
          { text: 'a night line', tags: ['night'] },
          { text: 'a day line', tags: ['day'] },
          { text: 'an untagged line' },
        ],
      },
    ],
  };

  test('unticking a tag takes its lyrics off the wall, and Show all brings them back', async ({
    page,
  }) => {
    await openSite(page, content);
    await page.getByText('Filter by tag').click();

    await page.getByRole('checkbox', { name: 'night (1)' }).uncheck();

    await expect(page.getByText('a night line')).toHaveCount(0);
    await expect(page.getByText('a day line')).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Showing 2 of 3 lyrics.');

    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(page.getByText('a night line')).toBeVisible();
  });

  test('Hide all, then one tag, shows only that tag’s lyrics', async ({ page }) => {
    await openSite(page, content);
    await page.getByText('Filter by tag').click();

    await page.getByRole('button', { name: 'Hide all' }).click();
    await expect(page.getByRole('status')).toHaveText(
      'No lyrics showing. Tick a tag to show its lyrics.',
    );
    await page.getByRole('checkbox', { name: 'day (1)' }).check();

    await expect(page.locator('figure.scrap:not(.scrap--about)')).toHaveCount(1);
    await expect(page.getByText('a day line')).toBeVisible();
  });

  test('the open filter has no accessibility problems', async ({ page }) => {
    await openSite(page, content);
    await page.getByText('Filter by tag').click();

    const results = await new AxeBuilder({ page }).include('.tag-filter').analyze();

    expect(results.violations).toEqual([]);
  });
});
