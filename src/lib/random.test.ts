import { describe, expect, it } from 'vitest';
import { createSeededRandom } from './random';

function draw(seed: string, count: number): number[] {
  const random = createSeededRandom(seed);
  return Array.from({ length: count }, () => random.next());
}

describe('createSeededRandom', () => {
  it('produces the same sequence for the same seed', () => {
    expect(draw('seed', 20)).toEqual(draw('seed', 20));
  });

  it('produces different sequences for different seeds', () => {
    expect(draw('seed-a', 5)).not.toEqual(draw('seed-b', 5));
  });

  it('returns numbers in [0, 1)', () => {
    for (const value of draw('range', 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('keeps between() inside the requested bounds', () => {
    const random = createSeededRandom('between');
    for (let i = 0; i < 500; i++) {
      const value = random.between(-5, 5);
      expect(value).toBeGreaterThanOrEqual(-5);
      expect(value).toBeLessThan(5);
    }
  });

  it('eventually picks every item of a list', () => {
    const random = createSeededRandom('pick');
    const picked = new Set(Array.from({ length: 200 }, () => random.pick(['a', 'b', 'c', 'd'])));
    expect(picked).toEqual(new Set(['a', 'b', 'c', 'd']));
  });

  it('refuses to pick from an empty list', () => {
    expect(() => createSeededRandom('x').pick([])).toThrow('Cannot pick from an empty list');
  });

  it('never picks a key whose weight is zero', () => {
    const random = createSeededRandom('weights');
    for (let i = 0; i < 300; i++) {
      expect(random.pickWeighted({ never: 0, always: 1 })).toBe('always');
    }
  });

  it('picks heavier keys more often', () => {
    const random = createSeededRandom('bias');
    const counts = { rare: 0, common: 0 };
    for (let i = 0; i < 2000; i++) counts[random.pickWeighted({ rare: 1, common: 9 })]++;
    expect(counts.common).toBeGreaterThan(counts.rare * 4);
  });

  it('refuses weights that add up to zero', () => {
    expect(() => createSeededRandom('x').pickWeighted({ a: 0 })).toThrow(
      'Weights must add up to more than zero',
    );
  });
});
