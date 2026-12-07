import { INK_TYPES, PAPER_TYPES, type InkType, type PaperType } from '../../data/style-overrides';
import type { Lyric } from '../../data/types';
import { createSeededRandom } from '../../lib/random';
import type { TapeType } from './materials';

/** Number of differently-seeded texture filters per paper edge, so neighbours don't match. */
export const TEXTURE_VARIANT_COUNT = 3;

/** Scraps tilt at most this many degrees either way. */
export const MAX_TILT_DEGREES = 5;
export const MAX_TAPE_TILT_DEGREES = 8;

/** Range for a scrap's minimum width, so short lyrics don't all come out the same size. */
export const MIN_WIDTH_RANGE_REM = { min: 10, max: 15 } as const;

const TAPE_WEIGHTS: Readonly<Record<TapeType, number>> = {
  none: 3,
  top: 4,
  corners: 2,
  washi: 2,
  clip: 2,
};

/** Everything that decides how one scrap looks. */
export interface ScrapStyle {
  paper: PaperType;
  ink: InkType;
  tape: TapeType;
  /** Rotation of the whole scrap, in degrees. */
  tilt: number;
  /** Extra rotation of the tape strips, in degrees. */
  tapeTilt: number;
  /** Which seeded texture filter to use, 0 to TEXTURE_VARIANT_COUNT - 1. */
  textureVariant: number;
  minWidthRem: number;
}

/**
 * Picks a scrap's look from its lyric ID, so the wall looks hand-made but is identical on
 * every visit. Author overrides win. Every value is always drawn, in a fixed order, so an
 * override never shifts the other random choices.
 */
export function pickScrapStyle(lyric: Pick<Lyric, 'id' | 'paper' | 'ink'>): ScrapStyle {
  const random = createSeededRandom(lyric.id);
  const paper = random.pick(PAPER_TYPES);
  const ink = random.pick(INK_TYPES);
  const tape = random.pickWeighted(TAPE_WEIGHTS);
  const tilt = random.between(-MAX_TILT_DEGREES, MAX_TILT_DEGREES);
  const tapeTilt = random.between(-MAX_TAPE_TILT_DEGREES, MAX_TAPE_TILT_DEGREES);
  const textureVariant = Math.floor(random.next() * TEXTURE_VARIANT_COUNT);
  const minWidthRem = random.between(MIN_WIDTH_RANGE_REM.min, MIN_WIDTH_RANGE_REM.max);

  return {
    paper: lyric.paper ?? paper,
    ink: lyric.ink ?? ink,
    tape,
    tilt,
    tapeTilt,
    textureVariant,
    minWidthRem,
  };
}
