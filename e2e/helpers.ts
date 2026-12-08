import type { Page } from '@playwright/test';
import { INK_TYPES, PAPER_TYPES } from '../src/data/style-overrides';

export const FONT_FAMILIES = [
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
export function everyCombinationContent() {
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

/** Opens the site, optionally serving `content` instead of the real content.json. */
export async function openSite(page: Page, content?: unknown): Promise<void> {
  if (content !== undefined) {
    await page.route('**/content/content.json', (route) => route.fulfill({ json: content }));
  }
  await page.goto('/');
  await waitForLayout(page);
}

/** Waits until every font is loaded, the wall has been arranged with them, and what's in view has landed. */
export async function waitForLayout(page: Page): Promise<void> {
  await page.locator('.wall.is-laid-out').waitFor();
  // fonts.ready alone can resolve before the browser has even started loading a font,
  // so request each family explicitly, then give the relayout a frame to run.
  await page.evaluate(
    (families) => Promise.all(families.map((family) => document.fonts.load(`16px "${family}"`))),
    FONT_FAMILIES,
  );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await waitForAnimations(page);
}

/**
 * Waits for running animations, such as scraps being put on the wall, to finish, so
 * positions and sizes measured next are the final ones.
 */
export async function waitForAnimations(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))),
  );
}
