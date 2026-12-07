import { hashString } from './hash';

/** A deterministic random source: the same seed always yields the same sequence. */
export interface SeededRandom {
  /** Next number in [0, 1). */
  next(): number;
  /** Next number in [min, max). */
  between(min: number, max: number): number;
  /** One item from a non-empty list. */
  pick<T>(items: readonly T[]): T;
  /** One key, chosen with probability proportional to its weight. */
  pickWeighted<K extends string>(weights: Readonly<Record<K, number>>): K;
}

/**
 * Creates a seeded random source (mulberry32), so "random" styling stays identical on
 * every visit. Not suitable for anything security-related.
 */
export function createSeededRandom(seed: string): SeededRandom {
  let state = hashString(seed);

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    between: (min, max) => min + next() * (max - min),
    pick(items) {
      if (items.length === 0) {
        throw new Error('Cannot pick from an empty list');
      }
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    pickWeighted(weights) {
      const entries = Object.entries(weights) as [keyof typeof weights, number][];
      const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
      if (total <= 0) {
        throw new Error('Weights must add up to more than zero');
      }
      let remaining = next() * total;
      for (const [key, weight] of entries) {
        remaining -= weight;
        if (remaining < 0) return key;
      }
      return entries[entries.length - 1]![0];
    },
  };
}
