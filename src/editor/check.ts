import { ContentError } from '../data/content-error';
import { normalizeContent } from '../data/normalize';
import type { Content } from '../data/types';
import { validateContent } from '../data/validate';
import { toContentData } from './content-file';
import type { Draft } from './draft';

export type CheckResult = { content: Content } | { problems: readonly string[] };

/**
 * Runs the site's own checks on the draft, so the editor reports exactly what the wall
 * would, worded the same way.
 *
 * @param contentUrl where `content.json` will live; image paths are resolved against it.
 * @returns the content as the wall would show it, or every problem found.
 */
export function checkDraft(draft: Draft, contentUrl: URL): CheckResult {
  try {
    return { content: normalizeContent(validateContent(toContentData(draft)), contentUrl) };
  } catch (error) {
    if (error instanceof ContentError) return { problems: error.problems };
    throw error;
  }
}

/**
 * Points the content's images at where the browser can show them now: images picked in
 * the editor aren't at their content-folder address until they're uploaded.
 *
 * @param previewUrl the address to show the image at `url` from, if it's a picked one.
 */
export function withPreviewImages(
  content: Content,
  previewUrl: (url: string) => string | undefined,
): Content {
  const shown = (url: string) => previewUrl(url) ?? url;
  const songs = new Map(
    content.lyrics.map(({ song }) => [
      song,
      song.coverUrl === undefined ? song : { ...song, coverUrl: shown(song.coverUrl) },
    ]),
  );
  return {
    ...content,
    lyrics: content.lyrics.map((lyric) => ({ ...lyric, song: songs.get(lyric.song)! })),
    stickers: content.stickers.map((sticker) => ({ ...sticker, url: shown(sticker.url) })),
    photos: content.photos.map((photo) => ({ ...photo, url: shown(photo.url) })),
  };
}
