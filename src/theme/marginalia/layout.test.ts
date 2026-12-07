import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../lib/random';
import {
  computeLayout,
  LAYOUT_SETTINGS,
  rectsOverlap,
  rotatedBounds,
  type LayoutDecoration,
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

/** Stickers and covers next to about half the scraps, sized and tilted like the real ones. */
function makeDecorations(
  items: readonly LayoutItem[],
  layer: LayoutDecoration['layer'] = 'above',
): LayoutDecoration[] {
  return items.flatMap((item) => {
    const random = createSeededRandom(`${item.id}:decoration`);
    if (random.next() < 0.5) return [];
    const size = random.between(90, 170);
    return [
      {
        id: `${layer}-${item.id}`,
        width: size,
        height: size * random.between(0.9, 1.3),
        tilt: random.between(-15, 15),
        anchorId: item.id,
        layer,
      },
    ];
  });
}

function decorationBounds(decoration: LayoutDecoration, placement: Placement): Rect {
  return rotatedBounds(
    { x: placement.x, y: placement.y, width: decoration.width, height: decoration.height },
    { x: placement.x + decoration.width / 2, y: placement.y + decoration.height / 2 },
    decoration.tilt,
  );
}

function layOutWithDecorations(
  items: readonly LayoutItem[],
  decorations: readonly LayoutDecoration[],
  width: number,
) {
  const layout = computeLayout(items, width, decorations);
  const byId = new Map(layout.placements.map((placement) => [placement.id, placement]));
  const placementOf = (id: string) => {
    const placement = byId.get(id);
    if (!placement) throw new Error(`${id} was not placed`);
    return placement;
  };
  return {
    ...layout,
    scraps: items.map((item) => ({ id: item.id, ...placedRects(item, placementOf(item.id)) })),
    decorations: decorations.map((decoration) => ({
      decoration,
      bounds: decorationBounds(decoration, placementOf(decoration.id)),
    })),
  };
}

describe('computeLayout with decorations', () => {
  it.each([320, 375, 768, 1024, 1280, 1920])(
    'never puts a decoration on any text at %ipx',
    (width) => {
      const items = makeItems(40).map((item) => ({
        ...item,
        width: Math.min(item.width, width - 60),
      }));
      const { scraps, decorations } = layOutWithDecorations(items, makeDecorations(items), width);

      const problems = decorations.flatMap(({ decoration, bounds }) =>
        scraps
          .filter((scrap) => rectsOverlap(bounds, scrap.text))
          .map((scrap) => `${decoration.id} covers the text of ${scrap.id}`),
      );
      expect(problems).toEqual([]);
    },
  );

  it('still never lets a scrap cover another scrap’s text', () => {
    const items = makeItems(40);
    const { scraps } = layOutWithDecorations(items, makeDecorations(items), 1280);

    const problems = scraps.flatMap((a) =>
      scraps.filter((b) => a !== b && rectsOverlap(a.paper, b.text)).map((b) => `${a.id}/${b.id}`),
    );
    expect(problems).toEqual([]);
  });

  it('keeps that guarantee for many different walls', () => {
    for (let seed = 0; seed < 25; seed++) {
      const items = makeItems(25, `decorated-${seed}`);
      const { scraps, decorations } = layOutWithDecorations(items, makeDecorations(items), 1100);
      const covered = decorations.some(({ bounds }) =>
        scraps.some((scrap) => rectsOverlap(bounds, scrap.text)),
      );
      expect(covered).toBe(false);
    }
  });

  it('never stacks one decoration on another', () => {
    const items = makeItems(40);
    const extra = makeDecorations(items).map((decoration) => ({
      ...decoration,
      id: `second-${decoration.id}`,
    }));
    const { decorations } = layOutWithDecorations(
      items,
      [...makeDecorations(items), ...extra],
      1280,
    );

    const stacked = decorations.some((a, i) =>
      decorations.some((b, j) => i < j && rectsOverlap(a.bounds, b.bounds)),
    );
    expect(stacked).toBe(false);
  });

  it.each([375, 900, 1600])('keeps every decoration inside the wall at %ipx', (width) => {
    const items = makeItems(30).map((item) => ({
      ...item,
      width: Math.min(item.width, width - 60),
    }));
    const all = [...makeDecorations(items), ...makeDecorations(items, 'below')];
    const { decorations } = layOutWithDecorations(items, all, width);

    for (const { bounds } of decorations) {
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    }
  });

  it('puts each decoration on the edge of its own scrap when there is room', () => {
    const items = makeItems(8);
    const { scraps, decorations } = layOutWithDecorations(items, makeDecorations(items), 1600);

    for (const { decoration, bounds } of decorations) {
      const anchor = scraps.find((scrap) => scrap.id === decoration.anchorId)!;
      expect(rectsOverlap(bounds, anchor.paper)).toBe(true);
    }
  });

  it('places a decoration under its scrap on a phone, where the sides are off the wall', () => {
    const items = makeItems(4).map((item) => ({ ...item, width: 320, tilt: 0 }));
    const decoration: LayoutDecoration = {
      id: 'sticker',
      width: 120,
      height: 120,
      tilt: 0,
      anchorId: items[0]!.id,
      layer: 'above',
    };
    const { scraps, decorations } = layOutWithDecorations(items, [decoration], 375);

    const anchor = scraps[0]!;
    const bounds = decorations[0]!.bounds;
    expect(bounds.y).toBeGreaterThan(anchor.text.y + anchor.text.height - 1);
    expect(bounds.y).toBeLessThan(anchor.paper.y + anchor.paper.height);
  });

  it('makes the wall tall enough for decorations above the paper', () => {
    const items = makeItems(20);
    const { decorations, height } = layOutWithDecorations(items, makeDecorations(items), 1000);

    for (const { bounds } of decorations) {
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    }
  });

  it('fits stains inside the wall without making it taller', () => {
    const items = makeItems(20);
    const plain = computeLayout(items, 1000);
    const { decorations, height } = layOutWithDecorations(
      items,
      makeDecorations(items, 'below'),
      1000,
    );

    expect(height).toBe(plain.height);
    for (const { bounds } of decorations) {
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(height);
    }
  });

  it('never moves a scrap to make room for a stain', () => {
    const items = makeItems(30);
    const { placements } = computeLayout(items, 1280, makeDecorations(items, 'below'));
    const scrapPlacements = placements.slice(0, items.length);
    expect(scrapPlacements).toEqual(computeLayout(items, 1280).placements);
  });

  it('lists each scrap followed by its decorations, with stains last', () => {
    const items = makeItems(3);
    const decoration = (id: string, anchorId: string, layer: LayoutDecoration['layer']) => ({
      id,
      width: 80,
      height: 80,
      tilt: 0,
      anchorId,
      layer,
    });
    const { placements } = computeLayout(items, 1200, [
      decoration('stain', 'lyric-0', 'below'),
      decoration('cover', 'lyric-1', 'above'),
      decoration('sticker', 'lyric-0', 'above'),
    ]);

    expect(placements.map((placement) => placement.id)).toEqual([
      'lyric-0',
      'sticker',
      'lyric-1',
      'cover',
      'lyric-2',
      'stain',
    ]);
  });

  it('gives the same layout for the same content and width', () => {
    const items = makeItems(20);
    const decorations = makeDecorations(items);
    expect(computeLayout(items, 1200, decorations)).toEqual(
      computeLayout(items, 1200, decorations),
    );
  });

  it('leaves out a decoration whose scrap is not on the wall', () => {
    const items = makeItems(2);
    const orphan: LayoutDecoration = {
      id: 'orphan',
      width: 80,
      height: 80,
      tilt: 0,
      anchorId: 'missing',
      layer: 'above',
    };
    const ids = computeLayout(items, 1000, [orphan]).placements.map((placement) => placement.id);
    expect(ids).not.toContain('orphan');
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

  it('does not count an empty rectangle inside another', () => {
    expect(
      rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 0, height: 0 }),
    ).toBe(false);
  });

  it('does not count rectangles that only touch', () => {
    expect(
      rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 10, height: 10 }),
    ).toBe(false);
  });
});
