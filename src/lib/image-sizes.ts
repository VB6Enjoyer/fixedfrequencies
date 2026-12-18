/** Which file to load for a picture on the wall, and which for a close look at it. */
export interface ImageSizes {
  wall: string;
  closeUp: string;
}

// Cover Art Archive serves its fronts at full size (often several megabytes) unless asked
// for one of its thumbnails: https://musicbrainz.org/doc/Cover_Art_Archive/API
const COVER_ART_ARCHIVE_FRONT =
  /^(https:\/\/coverartarchive\.org\/(?:release|release-group)\/[0-9a-f-]+\/front)$/i;
const COVER_ART_ARCHIVE_WALL_SIZE = '-500';
const COVER_ART_ARCHIVE_CLOSE_UP_SIZE = '-1200';

// Qobuz names cover sizes by suffix; _org and _max are the full-size originals.
const QOBUZ_FULL_SIZE = /^(https:\/\/static\.qobuz\.com\/images\/covers\/.+)_(?:org|max)\.jpg$/i;
const QOBUZ_WALL_SUFFIX = '_600.jpg';

/**
 * Picks a smaller version of a picture for the wall where its host offers one, keeping
 * the large one for when a visitor looks closer. Anything else loads as given.
 *
 * @example
 * imageSizes('https://coverartarchive.org/release-group/<id>/front')
 * // → { wall: '…/front-500', closeUp: '…/front-1200' }
 */
export function imageSizes(url: string): ImageSizes {
  const coverArtArchive = COVER_ART_ARCHIVE_FRONT.exec(url);
  if (coverArtArchive) {
    const [, front] = coverArtArchive;
    return {
      wall: `${front}${COVER_ART_ARCHIVE_WALL_SIZE}`,
      closeUp: `${front}${COVER_ART_ARCHIVE_CLOSE_UP_SIZE}`,
    };
  }
  const qobuz = QOBUZ_FULL_SIZE.exec(url);
  if (qobuz) {
    const [, stem] = qobuz;
    return { wall: `${stem}${QOBUZ_WALL_SUFFIX}`, closeUp: url };
  }
  return { wall: url, closeUp: url };
}
