import { createSeededRandom } from '../../lib/random';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A scrap as measured in the page, before it's positioned or rotated. */
export interface LayoutItem {
  id: string;
  width: number;
  height: number;
  /** The text's content box, relative to the scrap's top-left corner, before rotation. */
  text: Rect;
  /** Rotation in degrees, applied around the scrap's centre. */
  tilt: number;
}

/** Where a scrap's top-left corner goes (before rotation), in pixels from the wall's corner. */
export interface Placement {
  id: string;
  x: number;
  y: number;
}

export interface WallLayout {
  placements: Placement[];
  /** Height the wall needs to contain every scrap. */
  height: number;
}

export const LAYOUT_SETTINGS = {
  /** Space kept between the wall's sides and any scrap. Narrow screens use the smaller one. */
  sideMargin: { narrow: 12, wide: 32 },
  narrowBelow: 600,
  /** Preferred column width; the wall fits as many as it can. */
  columnWidth: 380,
  /** How far a scrap may stray sideways past its column. */
  columnOverhang: 48,
  /** Vertical distance from the column's bottom. Negative values let paper margins overlap. */
  gap: { min: -30, max: 40 },
  /** Columns this close to the shortest one are also candidates, so the order isn't rigid. */
  columnSlack: 56,
  /** Room around the paper for tape and shadow that must not land on other text. */
  footprintPadding: 8,
  /**
   * A scrap counts as occupying a column when it covers at least this share of its width.
   * Smaller overhangs don't push the neighbouring column down; collision checks cover them.
   */
  columnCoverage: 0.3,
} as const;

interface Shape {
  /** Everything the scrap can cover: rotated paper plus tape and shadow room. */
  footprint: Rect;
  /** Area of the rotated text that nothing may cover. */
  text: Rect;
}

interface PlacedShape extends Shape {
  id: string;
}

/**
 * Scatters scraps across a wall of the given width.
 *
 * Scraps go into loose columns, one after another (so the visual order roughly follows
 * the content order), with seeded jitter in position and spacing. Paper may overlap
 * paper, but a scrap's footprint never touches another scrap's text: when it would, the
 * scrap slides down until it's clear. Each scrap's jitter comes from its own ID, so
 * adding a lyric doesn't reshuffle the randomness of the others, and the same content
 * at the same width always gives the same layout.
 */
export function computeLayout(items: readonly LayoutItem[], wallWidth: number): WallLayout {
  const settings = LAYOUT_SETTINGS;
  const margin =
    wallWidth < settings.narrowBelow ? settings.sideMargin.narrow : settings.sideMargin.wide;
  const usableWidth = Math.max(0, wallWidth - 2 * margin);
  const columnCount = Math.max(1, Math.floor(usableWidth / settings.columnWidth));
  const columnWidth = usableWidth / columnCount;
  const columnBottoms: number[] = new Array<number>(columnCount).fill(0);

  const placed: PlacedShape[] = [];
  const placements: Placement[] = [];

  for (const item of items) {
    const random = createSeededRandom(`${item.id}:layout`);
    const columnChoice = random.next();
    const offsetChoice = random.next();
    const gapChoice = random.next();

    const shape = shapeOf(item);
    const column = chooseColumn(columnBottoms, columnChoice, settings.columnSlack);
    const columnLeft = margin + column * columnWidth;

    const leftmost = Math.max(margin, columnLeft - settings.columnOverhang);
    const rightmost = Math.min(
      wallWidth - margin - shape.footprint.width,
      columnLeft + columnWidth - shape.footprint.width + settings.columnOverhang,
    );
    // A scrap too wide for its slot is centred on the wall instead.
    const footprintLeft =
      rightmost >= leftmost
        ? leftmost + offsetChoice * (rightmost - leftmost)
        : (wallWidth - shape.footprint.width) / 2;

    const gap = settings.gap.min + gapChoice * (settings.gap.max - settings.gap.min);
    const footprintTop = Math.max(0, (columnBottoms[column] ?? 0) + gap);

    const x = footprintLeft - shape.footprint.x;
    const y = slideClear(shape, x, footprintTop - shape.footprint.y, placed);

    const finalShape = translateShape(shape, x, y);
    placed.push({ id: item.id, ...finalShape });
    placements.push({ id: item.id, x, y });
    raiseColumns(columnBottoms, finalShape.footprint, margin, columnWidth);
  }

  const height = placed.reduce((max, shape) => Math.max(max, bottom(shape.footprint)), 0);
  return { placements, height };
}

/** Bounding box of `rect` after rotating it by `degrees` around `center`. */
export function rotatedBounds(rect: Rect, center: { x: number; y: number }, degrees: number): Rect {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const corners = [
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y],
    [rect.x, rect.y + rect.height],
    [rect.x + rect.width, rect.y + rect.height],
  ].map(([px = 0, py = 0]) => {
    const dx = px - center.x;
    const dy = py - center.y;
    return [center.x + dx * cos - dy * sin, center.y + dx * sin + dy * cos] as const;
  });
  const xs = corners.map(([px]) => px);
  const ys = corners.map(([, py]) => py);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

/** True when two rectangles share any area; touching edges don't count. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** The scrap's footprint and text area relative to its unrotated top-left corner. */
function shapeOf(item: LayoutItem): Shape {
  const center = { x: item.width / 2, y: item.height / 2 };
  const paper = rotatedBounds(
    { x: 0, y: 0, width: item.width, height: item.height },
    center,
    item.tilt,
  );
  const padding = LAYOUT_SETTINGS.footprintPadding;
  return {
    footprint: {
      x: paper.x - padding,
      y: paper.y - padding,
      width: paper.width + 2 * padding,
      height: paper.height + 2 * padding,
    },
    text: rotatedBounds(item.text, center, item.tilt),
  };
}

function chooseColumn(columnBottoms: readonly number[], choice: number, slack: number): number {
  const shortest = Math.min(...columnBottoms);
  const candidates = columnBottoms
    .map((columnBottom, index) => ({ columnBottom, index }))
    .filter(({ columnBottom }) => columnBottom <= shortest + slack)
    .map(({ index }) => index);
  return candidates[Math.floor(choice * candidates.length)] ?? 0;
}

/**
 * Moves a scrap down from `startY` until its footprint is off every placed scrap's text
 * and its text is clear of every placed scrap's footprint. Only ever moves down, so it
 * always finishes.
 */
function slideClear(shape: Shape, x: number, startY: number, placed: readonly Shape[]): number {
  let y = startY;
  let moved = true;
  while (moved) {
    moved = false;
    const current = translateShape(shape, x, y);
    for (const other of placed) {
      let neededY = y;
      if (rectsOverlap(current.footprint, other.text)) {
        neededY = Math.max(neededY, bottom(other.text) - shape.footprint.y);
      }
      if (rectsOverlap(current.text, other.footprint)) {
        neededY = Math.max(neededY, bottom(other.footprint) - shape.text.y);
      }
      if (neededY > y) {
        y = neededY;
        moved = true;
        break;
      }
    }
  }
  return y;
}

function raiseColumns(
  columnBottoms: number[],
  footprint: Rect,
  margin: number,
  columnWidth: number,
): void {
  columnBottoms.forEach((columnBottom, index) => {
    const columnLeft = margin + index * columnWidth;
    const overlap =
      Math.min(footprint.x + footprint.width, columnLeft + columnWidth) -
      Math.max(footprint.x, columnLeft);
    if (overlap >= columnWidth * LAYOUT_SETTINGS.columnCoverage) {
      columnBottoms[index] = Math.max(columnBottom, bottom(footprint));
    }
  });
}

function translateShape(shape: Shape, x: number, y: number): Shape {
  return { footprint: translate(shape.footprint, x, y), text: translate(shape.text, x, y) };
}

function translate(rect: Rect, x: number, y: number): Rect {
  return { ...rect, x: rect.x + x, y: rect.y + y };
}

function bottom(rect: Rect): number {
  return rect.y + rect.height;
}
