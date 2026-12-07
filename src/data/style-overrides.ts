/**
 * Optional per-lyric look overrides that content authors can set in `content.json`.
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

export type PaperType = (typeof PAPER_TYPES)[number];
export type InkType = (typeof INK_TYPES)[number];
