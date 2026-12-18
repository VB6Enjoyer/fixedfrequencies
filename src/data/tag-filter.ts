import type { Content, Lyric } from './types';

/** How many lyrics have each tag, for the filter's choices. */
export interface TagCounts {
  /** Every tag with its number of lyrics, in alphabetical order. */
  tags: { tag: string; count: number }[];
  /** Lyrics with no tags at all. */
  untagged: number;
}

/** What a visitor chose to hide. */
export interface TagChoice {
  hiddenTags: ReadonlySet<string>;
  untaggedHidden: boolean;
}

export const SHOW_EVERYTHING: TagChoice = { hiddenTags: new Set(), untaggedHidden: false };

export function countTags(lyrics: readonly Lyric[]): TagCounts {
  const counts = new Map<string, number>();
  let untagged = 0;
  for (const lyric of lyrics) {
    if (lyric.tags.length === 0) untagged += 1;
    for (const tag of new Set(lyric.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const tags = [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
  return { tags, untagged };
}

/**
 * Keeps the lyrics the visitor still wants to see: one with tags stays while any of them is
 * shown, one without tags stays unless untagged lyrics are hidden. Stickers and photos are
 * kept; the content is not changed.
 */
export function filterByTags(content: Content, choice: TagChoice): Content {
  return { ...content, lyrics: content.lyrics.filter((lyric) => isShownBy(choice, lyric)) };
}

export function isShownBy({ hiddenTags, untaggedHidden }: TagChoice, lyric: Lyric): boolean {
  if (lyric.tags.length === 0) return !untaggedHidden;
  return lyric.tags.some((tag) => !hiddenTags.has(tag));
}
