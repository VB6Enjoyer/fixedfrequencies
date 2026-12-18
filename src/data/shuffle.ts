import type { Content, Lyric, Song } from './types';

/** A source of numbers in [0, 1), like `Math.random`. */
export type RandomNumber = () => number;

/**
 * Puts the songs, stickers and photos in a new random order, for a site that asks to be
 * shuffled on every visit. A song's lyrics stay together and in their order, so its cover
 * stays by its first one. The content is not changed.
 */
export function shuffleContent(content: Content, random: RandomNumber = Math.random): Content {
  return {
    ...content,
    lyrics: shuffled(groupBySong(content.lyrics), random).flat(),
    stickers: shuffled(content.stickers, random),
    photos: shuffled(content.photos, random),
  };
}

function groupBySong(lyrics: readonly Lyric[]): Lyric[][] {
  const groups = new Map<Song, Lyric[]>();
  for (const lyric of lyrics) {
    const group = groups.get(lyric.song);
    if (group) group.push(lyric);
    else groups.set(lyric.song, [lyric]);
  }
  return [...groups.values()];
}

/** A shuffled copy (Fisher–Yates), every order equally likely. */
function shuffled<T>(items: readonly T[], random: RandomNumber): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}
