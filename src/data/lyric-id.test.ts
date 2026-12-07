import { describe, expect, it } from 'vitest';
import { createLyricId, slugify } from './lyric-id';

describe('createLyricId', () => {
  it('returns the same ID for the same lyric every time', () => {
    expect(createLyricId('Artist', 'Song', 'some words')).toBe(
      createLyricId('Artist', 'Song', 'some words'),
    );
  });

  it('starts with a slug of the song title followed by a short hash', () => {
    expect(createLyricId('Artist', 'Kitchen Static', 'words')).toMatch(
      /^kitchen-static-[0-9a-z]{7}$/,
    );
  });

  it('ignores changes in case and whitespace', () => {
    expect(createLyricId('Artist', 'Song', 'Some  words\nhere')).toBe(
      createLyricId('artist', 'song', ' some words here '),
    );
  });

  it('changes when the words change', () => {
    expect(createLyricId('Artist', 'Song', 'some words')).not.toBe(
      createLyricId('Artist', 'Song', 'other words'),
    );
  });

  it('distinguishes the same text by different artists', () => {
    expect(createLyricId('Artist A', 'Song', 'words')).not.toBe(
      createLyricId('Artist B', 'Song', 'words'),
    );
  });

  it('uses a generic prefix when the title has no Latin letters or digits', () => {
    expect(createLyricId('Band', '夜のラジオ', '星')).toMatch(/^lyric-[0-9a-z]{7}$/);
  });

  it('produces IDs that are safe to use in a URL fragment', () => {
    const id = createLyricId('Ärtist', 'Ça va? / "Yes!" #1', 'words');
    expect(encodeURIComponent(id)).toBe(id);
  });
});

describe('slugify', () => {
  it('strips accents and joins words with hyphens', () => {
    expect(slugify('Maré Baixa, Ça Va')).toBe('mare-baixa-ca-va');
  });

  it('trims leading and trailing punctuation', () => {
    expect(slugify('  ...hello!  ')).toBe('hello');
  });

  it('caps the length without leaving a trailing hyphen', () => {
    const slug = slugify('a very long song title that keeps going and going');
    expect(slug.length).toBeLessThanOrEqual(32);
    expect(slug).not.toMatch(/-$/);
  });
});
