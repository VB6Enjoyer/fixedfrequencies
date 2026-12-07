import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../lib/random';
import {
  computeLayout,
  LAYOUT_SETTINGS,
  rectsOverlap,
  rotatedBounds,
  type LayoutItem,
  type Placement,
  type Rect,
} from './layout';

const PADDING = 28;

/** Scraps with varied, seeded sizes and tilts, like a real wall. */
function makeItems(count: number, seed = 'items'): LayoutItem[] {
  const random = createSeededRandom(seed);
  return Array.from({ length: count }, (_, index) => {
    const width = random.between(170, 430);
    const height = random.between(110, 320);
    return {
      id: `lyric-${index}`,
      width,
      height,
      text: { x: PADDING, y: PADDING, width: width - 2 * PADDING, height: height - 2 * PADDING },
      tilt: random.between(-5, 5),
    };
  });
}

function placedRects(item: LayoutItem, placement: Placement) {
  const center = { x: placement.x + item.width / 2, y: placement.y + item.height / 2 };
  const paper = rotatedBounds(
    { x: placement.x, y: placement.y, width: item.width, height: item.height },
    center,
    item.tilt,
  );
  const text = rotatedBounds(
    { ...item.text, x: placement.x + item.text.x, y: placement.y + item.text.y },
    center,
    item.tilt,
  );
  return { paper, text };
}

function coveredTexts(items: readonly LayoutItem[], placements: readonly Placement[]): string[] {
  const rects = items.map((item, index) => placedRects(item, placements[index]!));
  const problems: string[] = [];
  rects.forEach((a, i) =>
    rects.forEach((b, j) => {
      if (i !== j && rectsOverlap(a.paper, b.text)) {
        problems.push(`${items[i]!.id} covers the text of ${items[j]!.id}`);
      }
    }),
  );
  return problems;
}

describe('computeLayout', () => {
  it.each([320, 375, 768, 1024, 1280, 1920])(
    'never lets a scrap cover another scrap’s text at %ipx',
    (width) => {
      const items = makeItems(60);
      const { placements } = computeLayout(items, width);
      expect(coveredTexts(items, placements)).toEqual([]);
    },
  );

  it('keeps that guarantee for many different walls', () => {
    for (let seed = 0; seed < 25; seed++) {
      const items = makeItems(30, `wall-${seed}`);
      const { placements } = computeLayout(items, 1100);
      expect(coveredTexts(items, placements)).toEqual([]);
    }
  });

  it('places every item once, in content order', () => {
    const items = makeItems(10);
    expect(computeLayout(items, 1000).placements.map((placement) => placement.id)).toEqual(
      items.map((item) => item.id),
    );
  });

  it('gives the same layout for the same content and width', () => {
    const items = makeItems(20);
    expect(computeLayout(items, 1200)).toEqual(computeLayout(items, 1200));
  });

  it('keeps an existing scrap’s jitter when a new lyric is added after it', () => {
    const items = makeItems(5);
    const before = computeLayout(items, 1200).placements;
    const after = computeLayout([...items, ...makeItems(1, 'extra')], 1200).placements;
    expect(after.slice(0, 5)).toEqual(before);
  });

  it.each([375, 900, 1600])('keeps every scrap inside the wall at %ipx', (width) => {
    const items = makeItems(40).map((item) => ({
      ...item,
      // Narrow enough to fit, as the stylesheet guarantees.
      width: Math.min(item.width, width - 60),
      text: { ...item.text, width: Math.min(item.text.width, width - 60 - 2 * PADDING) },
    }));
    const { placements } = computeLayout(items, width);
    items.forEach((item, index) => {
      const { paper } = placedRects(item, placements[index]!);
      expect(paper.x).toBeGreaterThanOrEqual(0);
      expect(paper.x + paper.width).toBeLessThanOrEqual(width);
    });
  });

  it('reports a height that contains every scrap', () => {
    const items = makeItems(25);
    const { placements, height } = computeLayout(items, 1000);
    items.forEach((item, index) => {
      const { paper } = placedRects(item, placements[index]!);
      expect(paper.y + paper.height).toBeLessThanOrEqual(height);
    });
  });

  it('starts every scrap at or below the top of the wall', () => {
    const items = makeItems(25);
    const { placements } = computeLayout(items, 1000);
    items.forEach((item, index) => {
      expect(placedRects(item, placements[index]!).paper.y).toBeGreaterThanOrEqual(0);
    });
  });

  it('spreads scraps across several columns on a wide wall', () => {
    const items = makeItems(12);
    const xs = computeLayout(items, 1600).placements.map((placement) => placement.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(LAYOUT_SETTINGS.columnWidth * 2);
  });

  it('stacks scraps in a single loose column on a phone', () => {
    const items = makeItems(8).map((item) => ({ ...item, width: 300 }));
    const { placements } = computeLayout(items, 375);
    for (let i = 1; i < placements.length; i++) {
      expect(placements[i]!.y).toBeGreaterThan(placements[i - 1]!.y);
    }
  });

  it('lets paper margins overlap somewhere, for a scrapbook feel', () => {
    const items = makeItems(60);
    const { placements } = computeLayout(items, 1280);
    const papers = items.map((item, index) => placedRects(item, placements[index]!).paper);
    const overlapping = papers.some((a, i) => papers.some((b, j) => i < j && rectsOverlap(a, b)));
    expect(overlapping).toBe(true);
  });

  it('centres a scrap that is wider than the wall instead of failing', () => {
    const [item] = makeItems(1);
    const wide = { ...item!, width: 500, tilt: 0 };
    const { placements } = computeLayout([wide], 400);
    expect(placements[0]!.x).toBeCloseTo(-50, 0);
  });

  it('returns an empty layout for no items', () => {
    expect(computeLayout([], 1000)).toEqual({ placements: [], height: 0 });
  });
});

describe('rotatedBounds', () => {
  const square: Rect = { x: 0, y: 0, width: 10, height: 10 };

  it('leaves an unrotated rectangle unchanged', () => {
    expect(rotatedBounds(square, { x: 5, y: 5 }, 0)).toEqual(square);
  });

  it('grows a square rotated 45° to the width of its diagonal', () => {
    const bounds = rotatedBounds(square, { x: 5, y: 5 }, 45);
    expect(bounds.width).toBeCloseTo(Math.SQRT2 * 10);
    expect(bounds.x).toBeCloseTo(5 - (Math.SQRT2 * 10) / 2);
  });
});

describe('rectsOverlap', () => {
  it('detects shared area', () => {
    expect(
      rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 10, height: 10 }),
    ).toBe(true);
  });

  it('does not count rectangles that only touch', () => {
    expect(
      rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 10, height: 10 }),
    ).toBe(false);
  });
});
