import { createSeededRandom, type SeededRandom } from '../../lib/random';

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

/**
 * Something placed next to a scrap: an album cover, a sticker or a stain. Measured like a
 * scrap, but it has no text of its own to protect.
 */
export interface LayoutDecoration {
  id: string;
  width: number;
  height: number;
  /** Rotation in degrees, applied around the decoration's centre. */
  tilt: number;
  /** ID of the scrap it goes next to. Decorations whose scrap isn't in the layout are left out. */
  anchorId: string;
  /**
   * `above`: lies on top of paper but never on any text, and later scraps keep their text
   * off it. `below`: lies under everything (a stain on the desk), so it can go anywhere.
   */
  layer: 'above' | 'below';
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
  sideMargin: { narrow: 12, wide: 48 },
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
  /**
   * How far a decoration reaches into its scrap's footprint, in pixels: enough to sit on the
   * paper's edge (the footprint padding plus part of the paper's margin) without reaching text.
   */
  decorationReach: 30,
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

/** Horizontal room inside the wall's side margins. */
interface WallBounds {
  left: number;
  right: number;
}

interface DecorationContext {
  /** Footprint of the scrap the decoration goes next to. */
  anchor: Rect;
  wall: WallBounds;
  /** Scraps and decorations placed so far. */
  placed: readonly Shape[];
  /** Footprints of the `above` decorations placed so far. */
  placedDecorations: readonly Rect[];
}

const NO_TEXT: Rect = { x: 0, y: 0, width: 0, height: 0 };

/**
 * Scatters scraps across a wall of the given width, with their decorations beside them.
 *
 * Scraps go into loose columns, one after another (so the visual order roughly follows
 * the content order), with seeded jitter in position and spacing. Paper may overlap
 * paper, but a scrap's footprint never touches another scrap's text: when it would, the
 * scrap slides down until it's clear. Each scrap's jitter comes from its own ID, so
 * adding a lyric doesn't reshuffle the randomness of the others, and the same content
 * at the same width always gives the same layout.
 *
 * Each decoration is placed right after its scrap, overhanging one of the scrap's edges
 * (see placeDecoration). Placements come back in that order, each scrap followed by the
 * decorations above it, with stains (`below` decorations) at the end.
 */
export function computeLayout(
  items: readonly LayoutItem[],
  wallWidth: number,
  decorations: readonly LayoutDecoration[] = [],
): WallLayout {
  const settings = LAYOUT_SETTINGS;
  const margin =
    wallWidth < settings.narrowBelow ? settings.sideMargin.narrow : settings.sideMargin.wide;
  const usableWidth = Math.max(0, wallWidth - 2 * margin);
  const columnCount = Math.max(1, Math.floor(usableWidth / settings.columnWidth));
  const columnWidth = usableWidth / columnCount;
  const columnBottoms: number[] = new Array<number>(columnCount).fill(0);
  const wall: WallBounds = { left: margin, right: wallWidth - margin };
  const decorationsByAnchor = groupByAnchor(decorations);

  const placed: PlacedShape[] = [];
  const placedDecorations: Rect[] = [];
  const stains: { id: string; footprint: Rect; x: number; y: number }[] = [];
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

    for (const decoration of decorationsByAnchor.get(item.id) ?? []) {
      const decorationShape = decorationShapeOf(decoration);
      const corner = placeDecoration(decoration, decorationShape, {
        anchor: finalShape.footprint,
        wall,
        placed,
        placedDecorations,
      });
      const placedShape = translateShape(decorationShape, corner.x, corner.y);
      if (decoration.layer === 'below') {
        stains.push({ id: decoration.id, footprint: placedShape.footprint, ...corner });
        continue;
      }
      placed.push({ id: decoration.id, ...placedShape });
      placedDecorations.push(placedShape.footprint);
      placements.push({ id: decoration.id, ...corner });
      raiseColumns(columnBottoms, placedShape.footprint, margin, columnWidth);
    }
  }

  const height = placed.reduce((max, shape) => Math.max(max, bottom(shape.footprint)), 0);
  // Stains don't make the wall taller: they're nudged up to fit inside it instead.
  for (const stain of stains) {
    const shift = Math.max(Math.min(0, height - bottom(stain.footprint)), -stain.footprint.y);
    placements.push({ id: stain.id, x: stain.x, y: stain.y + shift });
  }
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

/** True when two rectangles share any area; touching edges and empty rectangles don't count. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  if (a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return false;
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

function decorationShapeOf(decoration: LayoutDecoration): Shape {
  return shapeOf({ ...decoration, text: NO_TEXT });
}

function groupByAnchor(decorations: readonly LayoutDecoration[]): Map<string, LayoutDecoration[]> {
  const groups = new Map<string, LayoutDecoration[]>();
  for (const decoration of decorations) {
    const group = groups.get(decoration.anchorId) ?? [];
    group.push(decoration);
    groups.set(decoration.anchorId, group);
  }
  return groups;
}

/**
 * Finds where a decoration's top-left corner goes (before rotation).
 *
 * It tries the spots around its scrap's edges in a seeded order and takes the first that
 * is inside the wall, off every text and off every other decoration. When none is free
 * (on a phone, the sides are off the wall), it goes under the scrap and slides down until
 * it's clear. Stains sit under everything, so they take the first spot, kept on the wall.
 */
function placeDecoration(
  decoration: LayoutDecoration,
  shape: Shape,
  context: DecorationContext,
): { x: number; y: number } {
  const random = createSeededRandom(`${decoration.id}:layout`);
  const { width, height } = shape.footprint;
  const spots = shuffled(edgeSpots(context.anchor, width, height), random);
  const toCorner = (spot: { x: number; y: number }) => ({
    x: spot.x - shape.footprint.x,
    y: spot.y - shape.footprint.y,
  });

  if (decoration.layer === 'below') {
    const [first = { x: context.anchor.x, y: context.anchor.y }] = spots;
    return toCorner({ x: keepOnWall(first.x, width, context.wall), y: Math.max(0, first.y) });
  }

  const free = spots.find((spot) => isFreeSpot({ ...spot, width, height }, context));
  return toCorner(free ?? spotBelow(context, width, height));
}

/** Spots overhanging each edge of the anchor, two per edge (footprint top-left corners). */
function edgeSpots(anchor: Rect, width: number, height: number): { x: number; y: number }[] {
  const reach = LAYOUT_SETTINGS.decorationReach;
  const sideTops = [anchor.y - height * 0.25, bottom(anchor) - height * 0.75];
  const edgeLefts = [anchor.x + anchor.width * 0.1, right(anchor) - width - anchor.width * 0.1];
  return [
    ...sideTops.map((y) => ({ x: right(anchor) - reach, y })),
    ...sideTops.map((y) => ({ x: anchor.x - width + reach, y })),
    ...edgeLefts.map((x) => ({ x, y: bottom(anchor) - reach })),
    ...edgeLefts.map((x) => ({ x, y: anchor.y - height + reach })),
  ];
}

function isFreeSpot(footprint: Rect, context: DecorationContext): boolean {
  return (
    footprint.x >= context.wall.left &&
    right(footprint) <= context.wall.right &&
    footprint.y >= 0 &&
    !context.placed.some((shape) => rectsOverlap(footprint, shape.text)) &&
    !context.placedDecorations.some((other) => rectsOverlap(footprint, other))
  );
}

/** Centred under the anchor, overhanging its bottom edge, then slid down until clear. */
function spotBelow(context: DecorationContext, width: number, height: number): Rect {
  const x = keepOnWall(context.anchor.x + (context.anchor.width - width) / 2, width, context.wall);
  const footprint = {
    x,
    y: bottom(context.anchor) - LAYOUT_SETTINGS.decorationReach,
    width,
    height,
  };
  const obstacles = [...context.placed.map((shape) => shape.text), ...context.placedDecorations];
  let blocker = obstacles.find((obstacle) => rectsOverlap(footprint, obstacle));
  // Only ever moves down, past one obstacle at a time, so it always finishes.
  while (blocker) {
    footprint.y = bottom(blocker);
    blocker = obstacles.find((obstacle) => rectsOverlap(footprint, obstacle));
  }
  return footprint;
}

/** Left edge that keeps something of `width` inside the wall, or centres it if it can't fit. */
function keepOnWall(left: number, width: number, wall: WallBounds): number {
  if (width > wall.right - wall.left) return (wall.left + wall.right - width) / 2;
  return Math.min(Math.max(left, wall.left), wall.right - width);
}

/** A copy of `items` in a seeded random order (Fisher–Yates). */
function shuffled<T>(items: readonly T[], random: SeededRandom): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random.next() * (index + 1));
    [result[index], result[swap]] = [result[swap] as T, result[index] as T];
  }
  return result;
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

function right(rect: Rect): number {
  return rect.x + rect.width;
}
