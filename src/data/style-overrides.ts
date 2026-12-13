/**
 * Optional look overrides that content authors can set in `content.json`.
 * Values are theme-neutral names; each theme decides how to draw them. Keep these lists
 * in sync with the `paper` and `ink` enums in `content.schema.json` (a test checks).
 */
export const PAPER_TYPES = [
  'notebook',
  'aged',
  'kraft',
  'index-card',
  'sticky-note',
  'receipt',
] as const;

export const INK_TYPES = [
  'ballpoint',
  'fountain-pen',
  'pencil',
  'marker',
  'typewriter',
  'print',
] as const;

/** How a song's album cover is shown; keep in sync with the song `coverStyle` enum in the schema. */
export const COVER_STYLES = ['instant-photo', 'magazine-cutout'] as const;

/** Shapes of photo print; keep in sync with the photo `shape` enum in the schema. */
export const PHOTO_SHAPES = ['square', 'portrait', 'landscape'] as const;

export type PaperType = (typeof PAPER_TYPES)[number];
export type InkType = (typeof INK_TYPES)[number];
export type CoverStyle = (typeof COVER_STYLES)[number];
export type PhotoShape = (typeof PHOTO_SHAPES)[number];
