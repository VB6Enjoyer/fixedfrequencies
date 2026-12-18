import { describe, expect, it } from 'vitest';
import { CONTENT_URL, minimalRawContent } from '../test/fixtures';
import { normalizeContent } from './normalize';
import { countTags, filterByTags, SHOW_EVERYTHING } from './tag-filter';
import type { RawLyric } from './types';

function contentWith(lyrics: RawLyric[]) {
  const raw = minimalRawContent();
  raw.songs[0]!.lyrics = lyrics;
  raw.stickers = [{ src: 'stickers/star.png', alt: '' }];
  return normalizeContent(raw, CONTENT_URL);
}

const content = contentWith([
  { text: 'night and radio', tags: ['night', 'radio'] },
  { text: 'just night', tags: ['night'] },
  { text: 'no tags' },
  { text: 'Autumn', tags: ['autumn'] },
]);

function textsFor(hidden: string[], untaggedHidden = false): string[] {
  return filterByTags(content, { hiddenTags: new Set(hidden), untaggedHidden }).lyrics.map(
    (lyric) => lyric.text,
  );
}

describe('countTags', () => {
  it('counts the lyrics with each tag, in alphabetical order, and those with none', () => {
    expect(countTags(content.lyrics)).toEqual({
      tags: [
        { tag: 'autumn', count: 1 },
        { tag: 'night', count: 2 },
        { tag: 'radio', count: 1 },
      ],
      untagged: 1,
    });
  });
});

describe('filterByTags', () => {
  it('shows everything when nothing is hidden', () => {
    expect(filterByTags(content, SHOW_EVERYTHING).lyrics).toEqual(content.lyrics);
  });

  it('hides a lyric once all of its tags are hidden', () => {
    expect(textsFor(['night'])).toEqual(['night and radio', 'no tags', 'Autumn']);
    expect(textsFor(['night', 'radio'])).toEqual(['no tags', 'Autumn']);
  });

  it('hides untagged lyrics only when asked to', () => {
    expect(textsFor([], true)).toEqual(['night and radio', 'just night', 'Autumn']);
  });

  it('keeps the stickers and photos, without changing the content it was given', () => {
    const before = structuredClone(content);

    const filtered = filterByTags(content, {
      hiddenTags: new Set(['night']),
      untaggedHidden: true,
    });

    expect(filtered.stickers).toEqual(content.stickers);
    expect(content).toEqual(before);
  });
});
