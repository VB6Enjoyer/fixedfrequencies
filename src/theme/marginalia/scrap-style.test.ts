import { describe, expect, it } from 'vitest';
import { INK_TYPES, PAPER_TYPES } from '../../data/style-overrides';
import { TAPE_TYPES } from './materials';
import {
  MAX_TAPE_TILT_DEGREES,
  MAX_TILT_DEGREES,
  MIN_WIDTH_RANGE_REM,
  pickScrapStyle,
  TEXTURE_VARIANT_COUNT,
} from './scrap-style';

const MANY_IDS = Array.from({ length: 600 }, (_, index) => `song-${index}-abc1234`);

describe('pickScrapStyle', () => {
  it('gives the same lyric the same style every time', () => {
    expect(pickScrapStyle({ id: 'porch-light-1fuye3l' })).toEqual(
      pickScrapStyle({ id: 'porch-light-1fuye3l' }),
    );
  });

  it('gives different lyrics different styles', () => {
    const styles = new Set(
      MANY_IDS.slice(0, 50).map((id) => JSON.stringify(pickScrapStyle({ id }))),
    );
    expect(styles.size).toBe(50);
  });

  it('uses the paper and ink the author chose', () => {
    const style = pickScrapStyle({ id: 'any', paper: 'receipt', ink: 'marker' });
    expect(style.paper).toBe('receipt');
    expect(style.ink).toBe('marker');
  });

  it('keeps every other choice unchanged when the author overrides paper or ink', () => {
    const { paper: _paper, ink: _ink, ...unforced } = pickScrapStyle({ id: 'any' });
    const {
      paper: _p,
      ink: _i,
      ...forced
    } = pickScrapStyle({
      id: 'any',
      paper: 'kraft',
      ink: 'pencil',
    });
    expect(forced).toEqual(unforced);
  });

  it('uses every paper, ink and tape style across many lyrics', () => {
    const styles = MANY_IDS.map((id) => pickScrapStyle({ id }));
    expect(new Set(styles.map((style) => style.paper))).toEqual(new Set(PAPER_TYPES));
    expect(new Set(styles.map((style) => style.ink))).toEqual(new Set(INK_TYPES));
    expect(new Set(styles.map((style) => style.tape))).toEqual(new Set(TAPE_TYPES));
  });

  it('uses every texture variant across many lyrics', () => {
    const variants = new Set(MANY_IDS.map((id) => pickScrapStyle({ id }).textureVariant));
    expect(variants).toEqual(new Set(Array.from({ length: TEXTURE_VARIANT_COUNT }, (_, i) => i)));
  });

  it('keeps tilts, tape tilts and widths within their limits', () => {
    for (const id of MANY_IDS) {
      const style = pickScrapStyle({ id });
      expect(Math.abs(style.tilt)).toBeLessThanOrEqual(MAX_TILT_DEGREES);
      expect(Math.abs(style.tapeTilt)).toBeLessThanOrEqual(MAX_TAPE_TILT_DEGREES);
      expect(style.minWidthRem).toBeGreaterThanOrEqual(MIN_WIDTH_RANGE_REM.min);
      expect(style.minWidthRem).toBeLessThan(MIN_WIDTH_RANGE_REM.max);
    }
  });
});
