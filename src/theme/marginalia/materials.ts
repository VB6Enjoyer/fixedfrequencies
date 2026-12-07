import type { InkType, PaperType } from '../../data/style-overrides';

/**
 * Base paper colours. Text contrast is tested against these after the wrinkle shading
 * darkens them, so check the contrast test still passes when changing one.
 */
export const PAPER_COLORS: Readonly<Record<PaperType, string>> = {
  notebook: '#f6f1e4',
  aged: '#e8d6ae',
  kraft: '#d8bb93',
  'index-card': '#f7f3ea',
  'sticky-note': '#f4df72',
  receipt: '#f4f1ea',
};

export const INK_COLORS: Readonly<Record<InkType, string>> = {
  ballpoint: '#1f2c75',
  'fountain-pen': '#1b1a2e',
  pencil: '#3b3836',
  marker: '#1a120c',
  typewriter: '#231f1b',
  print: '#2a1d14',
};

/** Torn paper gets ragged edges; cut paper (cards, sticky notes) stays nearly straight. */
export type PaperEdge = 'torn' | 'cut';

export const PAPER_EDGES: Readonly<Record<PaperType, PaperEdge>> = {
  notebook: 'torn',
  aged: 'torn',
  kraft: 'torn',
  'index-card': 'cut',
  'sticky-note': 'cut',
  receipt: 'torn',
};

/** How a scrap is held down: a style of tape, or a paper clip on its top edge. */
export const TAPE_TYPES = ['none', 'top', 'corners', 'washi', 'clip'] as const;
export type TapeType = (typeof TAPE_TYPES)[number];

/** How many tape strips each tape style uses. */
export const TAPE_STRIP_COUNTS: Readonly<Record<TapeType, number>> = {
  none: 0,
  top: 1,
  corners: 2,
  washi: 1,
  clip: 0,
};
