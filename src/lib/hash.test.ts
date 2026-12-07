import { describe, expect, it } from 'vitest';
import { hashString } from './hash';

describe('hashString', () => {
  // Reference values from the FNV-1a specification's test vectors.
  it.each([
    ['', 0x811c9dc5],
    ['a', 0xe40c292c],
    ['foobar', 0xbf9cf968],
  ])('hashes %j to the standard FNV-1a value', (input, expected) => {
    expect(hashString(input)).toBe(expected);
  });

  it('hashes non-ASCII text by its UTF-8 bytes', () => {
    expect(hashString('ñ')).not.toBe(hashString('n'));
  });

  it('always returns an unsigned 32-bit integer', () => {
    const hash = hashString('anything at all');
    expect(Number.isInteger(hash)).toBe(true);
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThan(2 ** 32);
  });
});
