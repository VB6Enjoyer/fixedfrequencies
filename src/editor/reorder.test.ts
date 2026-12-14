import { describe, expect, it } from 'vitest';
import { autoScrollSpeed, landingIndex } from './reorder';

// Four items 80px tall with 20px gaps: middles at 40, 140, 240 and 340.
const SLOTS = [0, 100, 200, 300].map((top) => ({ top, bottom: top + 80 }));

describe('landingIndex', () => {
  it('keeps the item in place until its leading edge crosses a neighbour’s middle', () => {
    expect(landingIndex(SLOTS, 1, 59)).toBe(1);
    expect(landingIndex(SLOTS, 1, -59)).toBe(1);
  });

  it('moves it down past every item whose middle its bottom has crossed', () => {
    expect(landingIndex(SLOTS, 1, 61)).toBe(2);
    expect(landingIndex(SLOTS, 0, 261)).toBe(3);
  });

  it('moves it up past every item whose middle its top has crossed', () => {
    expect(landingIndex(SLOTS, 3, -61)).toBe(2);
    expect(landingIndex(SLOTS, 3, -500)).toBe(0);
  });

  it('swaps with a tall neighbour after half its height, not all of it', () => {
    const slots = [
      { top: 0, bottom: 700 },
      { top: 720, bottom: 1420 },
    ];

    expect(landingIndex(slots, 1, -400)).toBe(0);
  });
});

describe('autoScrollSpeed', () => {
  it('doesn’t scroll away from the edges of the window', () => {
    expect(autoScrollSpeed(400, 800)).toBe(0);
  });

  it('scrolls up near the top and down near the bottom, faster closer to the edge', () => {
    expect(autoScrollSpeed(50, 800)).toBeLessThan(0);
    expect(autoScrollSpeed(0, 800)).toBeLessThan(autoScrollSpeed(50, 800));
    expect(autoScrollSpeed(760, 800)).toBeGreaterThan(0);
    expect(autoScrollSpeed(800, 800)).toBeGreaterThan(autoScrollSpeed(760, 800));
  });
});
