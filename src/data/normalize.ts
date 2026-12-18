import { ContentError } from './content-error';
import { createLyricId } from './lyric-id';
import { SITE_DEFAULTS } from './site-defaults';
import type { PhotoShape } from './style-overrides';
import type { Content, Lyric, RawContent, RawSong, Song } from './types';

const DEFAULT_PHOTO_SHAPE: PhotoShape = 'square';

/**
 * Converts validated raw content into the model the site renders: lyrics flattened into
 * one list (each pointing at its song), stable IDs assigned, defaults filled in and
 * image paths resolved against the content file's URL. Hidden lyrics are left out, and so
 * is a song whose lyrics are all hidden.
 *
 * @param contentUrl URL `content.json` was loaded from; image paths are relative to it.
 * @throws {ContentError} if the same lyric appears more than once.
 */
export function normalizeContent(raw: RawContent, contentUrl: URL): Content {
  const lyrics = raw.songs.flatMap((rawSong) => {
    const song = normalizeSong(rawSong, contentUrl);
    const shownLyrics = rawSong.lyrics.filter((rawLyric) => rawLyric.hidden !== true);
    return shownLyrics.map((rawLyric): Lyric => {
      const text = rawLyric.text.trim();
      return {
        id: createLyricId(song.artist, song.title, text),
        text,
        tags: rawLyric.tags ?? [],
        song,
        ...(rawLyric.lang !== undefined && { lang: rawLyric.lang }),
        ...(rawLyric.translation !== undefined && { translation: rawLyric.translation.trim() }),
        ...(rawLyric.paper !== undefined && { paper: rawLyric.paper }),
        ...(rawLyric.ink !== undefined && { ink: rawLyric.ink }),
      };
    });
  });

  assertUniqueIds(lyrics);

  return {
    site: {
      title: raw.site.title,
      translationLanguage: raw.site.translationLanguage ?? SITE_DEFAULTS.translationLanguage,
      description: raw.site.description?.trim() ?? SITE_DEFAULTS.description,
      repositoryUrl: raw.site.repository ?? SITE_DEFAULTS.repositoryUrl,
      shuffle: raw.site.shuffle ?? false,
      dropIn: raw.site.dropIn ?? false,
      tagFilter: raw.site.tagFilter ?? false,
      ...(raw.site.url !== undefined && { url: raw.site.url }),
    },
    lyrics,
    stickers: (raw.stickers ?? []).map((sticker) => ({
      url: new URL(sticker.src, contentUrl).href,
      alt: sticker.alt,
    })),
    photos: (raw.photos ?? []).map((photo) => ({
      url: new URL(photo.src, contentUrl).href,
      alt: photo.alt,
      shape: photo.shape ?? DEFAULT_PHOTO_SHAPE,
      ...(photo.caption !== undefined && { caption: photo.caption.trim() }),
    })),
  };
}

function normalizeSong(raw: RawSong, contentUrl: URL): Song {
  return {
    title: raw.title,
    artist: raw.artist,
    links: { ...raw.links },
    ...(raw.album !== undefined && { album: raw.album }),
    ...(raw.year !== undefined && { year: raw.year }),
    ...(raw.cover !== undefined && { coverUrl: new URL(raw.cover, contentUrl).href }),
    ...(raw.coverStyle !== undefined && { coverStyle: raw.coverStyle }),
  };
}

function assertUniqueIds(lyrics: readonly Lyric[]): void {
  const seen = new Set<string>();
  const problems: string[] = [];
  for (const lyric of lyrics) {
    if (seen.has(lyric.id)) {
      const excerpt = lyric.text.split('\n')[0];
      problems.push(
        `"${lyric.song.title}" by ${lyric.song.artist}: the lyric starting "${excerpt}" appears more than once`,
      );
    }
    seen.add(lyric.id);
  }
  if (problems.length > 0) {
    throw new ContentError(problems);
  }
}
