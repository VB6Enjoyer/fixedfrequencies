import { describe, expect, it } from 'vitest';
import { INK_TYPES, PAPER_TYPES } from '../../data/style-overrides';
import { INK_COLORS, PAPER_COLORS } from './materials';

// WCAG AA for normal text. Lyrics are mostly large text (3:1 would do), but we hold the
// stricter bar so small fonts like the typewriter and pencil stay readable too.
const MINIMUM_CONTRAST = 4.5;

// The crumple lighting darkens paper by up to roughly this much in its shadows.
const WRINKLE_SHADING = 0.88;

function relativeLuminance(hex: string, brightness = 1): number {
  const channels = [1, 3, 5].map((start) => {
    const value = (parseInt(hex.slice(start, start + 2), 16) * brightness) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [red = 0, green = 0, blue = 0] = channels;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground: number, background: number): number {
  return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
}

describe('paper and ink colours', () => {
  const combinations = PAPER_TYPES.flatMap((paper) =>
    INK_TYPES.map((ink) => [paper, ink] as const),
  );

  it.each(combinations)(
    '%s paper with %s ink stays readable even in the paper’s shadows',
    (paper, ink) => {
      const paperLuminance = relativeLuminance(PAPER_COLORS[paper], WRINKLE_SHADING);
      const inkLuminance = relativeLuminance(INK_COLORS[ink]);
      expect(contrastRatio(inkLuminance, paperLuminance)).toBeGreaterThanOrEqual(MINIMUM_CONTRAST);
    },
  );
});
