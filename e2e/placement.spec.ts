import { everyCombinationContent, openSite } from './helpers';
import { expect, test } from './test';

// A wall far taller than the window, so most of it starts out of view.
const LAST_SCRAP = 'figure.scrap >> nth=-1';

function dropInContent() {
  const content = everyCombinationContent();
  return { ...content, site: { ...content.site, dropIn: true } };
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('paper below the window waits out of sight and is put up as you scroll to it', async ({
  page,
}) => {
  await openSite(page, dropInContent());
  const last = page.locator(LAST_SCRAP);
  await expect(last).toHaveCSS('opacity', '0');

  await last.scrollIntoViewIfNeeded();

  await expect(last).toHaveCSS('opacity', '1');
});

test('the tape goes on once the paper has landed', async ({ page }) => {
  await openSite(page, dropInContent());
  const taped = page.locator('figure.scrap:has(.scrap__tape) >> nth=-1');

  await taped.scrollIntoViewIfNeeded();
  // Watch frame by frame for the moment the paper has landed (eased to all but fully there).
  const tapeWhenPaperLanded = await taped.evaluate(
    (scrap) =>
      new Promise<number>((resolve) => {
        const tape = scrap.querySelector('.scrap__tape')!;
        const check = () => {
          if (Number(getComputedStyle(scrap).opacity) >= 0.99) {
            resolve(Number(getComputedStyle(tape).opacity));
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      }),
  );

  expect(tapeWhenPaperLanded).toBeLessThan(0.5);
  await expect(taped.locator('.scrap__tape').first()).toHaveCSS('opacity', '1');
});

test('with reduced motion, everything is on the wall straight away', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSite(page, dropInContent());

  await expect(page.locator(LAST_SCRAP)).toHaveCSS('opacity', '1');
  await expect(page.locator('.is-unplaced')).toHaveCount(0);
});

test('a printed page shows everything, scrolled to or not', async ({ page }) => {
  await openSite(page, dropInContent());

  await page.emulateMedia({ media: 'print' });

  await expect(page.locator(LAST_SCRAP)).toHaveCSS('opacity', '1');
});

test('without the drop-in, the default, everything is on the wall straight away', async ({
  page,
}) => {
  await openSite(page, everyCombinationContent());

  await expect(page.locator(LAST_SCRAP)).toHaveCSS('opacity', '1');
  await expect(page.locator('.is-unplaced, .is-placed')).toHaveCount(0);
});
