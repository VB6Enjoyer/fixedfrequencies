import { describe, expect, it } from 'vitest';
import { CONTENT_URL, minimalRawContent } from '../test/fixtures';
import { normalizeContent } from './normalize';
import { shuffleContent } from './shuffle';
import type { RawSong } from './types';

function song(title: string, lyricCount: number): RawSong {
  return {
    title,
    artist: 'Artist',
    lyrics: Array.from({ length: lyricCount }, (_, index) => ({ text: `${title} ${index}` })),
  };
}

function contentWith(songs: RawSong[]) {
  const raw = minimalRawContent();
  raw.songs = songs;
  raw.stickers = ['a', 'b', 'c'].map((name) => ({ src: `stickers/${name}.png`, alt: name }));
  raw.photos = ['x', 'y', 'z'].map((name) => ({ src: `photos/${name}.jpg`, alt: name }));
  return normalizeContent(raw, CONTENT_URL);
}

/** Always picks the first remaining item, which moves the first one to the end. */
const alwaysZero = () => 0;

describe('shuffleContent', () => {
  it('reorders whole songs, keeping each song’s lyrics together and in order', () => {
    const content = contentWith([song('A', 2), song('B', 1), song('C', 2)]);

    const texts = shuffleContent(content, alwaysZero).lyrics.map((lyric) => lyric.text);

    expect(texts).toEqual(['B 0', 'C 0', 'C 1', 'A 0', 'A 1']);
  });

  it('reorders the stickers and the photos too', () => {
    const content = contentWith([song('A', 1)]);

    const shuffled = shuffleContent(content, alwaysZero);

    expect(shuffled.stickers.map((sticker) => sticker.alt)).toEqual(['b', 'c', 'a']);
    expect(shuffled.photos.map((photo) => photo.alt)).toEqual(['y', 'z', 'x']);
  });

  it('keeps every lyric, sticker and photo, without changing the content it was given', () => {
    const content = contentWith([song('A', 2), song('B', 3), song('C', 1), song('D', 1)]);
    const before = structuredClone(content);
    let seed = 0.37;
    const random = () => (seed = (seed * 9301 + 0.49297) % 1);

    const shuffled = shuffleContent(content, random);

    expect(content).toEqual(before);
    expect(shuffled.lyrics.map((lyric) => lyric.id).sort()).toEqual(
      content.lyrics.map((lyric) => lyric.id).sort(),
    );
    expect(shuffled.stickers).toHaveLength(3);
    expect(shuffled.photos).toHaveLength(3);
  });

  it('can produce every order of the songs', () => {
    const content = contentWith([song('A', 1), song('B', 1), song('C', 1)]);
    const orders = new Set<string>();
    // Every pair of choices the shuffle can make for three songs: 3 × 2 orders.
    for (const first of [0, 0.4, 0.8]) {
      for (const second of [0, 0.6]) {
        const choices = [first, second];
        const order = shuffleContent(content, () => choices.shift() ?? 0).lyrics.map(
          (lyric) => lyric.song.title,
        );
        orders.add(order.join(''));
      }
    }

    expect(orders.size).toBe(6);
  });
});
