import { hashString } from '../lib/hash';

const MAX_SLUG_LENGTH = 32;
const FALLBACK_PREFIX = 'lyric';
const HASH_LENGTH = 7;

/**
 * Builds a stable, URL-safe ID for a lyric, like `kitchen-static-1x9k2ab`.
 *
 * The readable part comes from the song title; the hash covers artist, title and text so
 * the ID survives reordering the file. Case and whitespace changes don't alter it, but
 * editing the words does (which breaks old links to that lyric).
 */
export function createLyricId(artist: string, songTitle: string, text: string): string {
  const slug = slugify(songTitle) || FALLBACK_PREFIX;
  const hash = hashString([artist, songTitle, text].map(normalizeForHash).join('\u0000'))
    .toString(36)
    .padStart(HASH_LENGTH, '0');
  return `${slug}-${hash}`;
}

/** Lowercase ASCII words joined by hyphens; accents are stripped, other scripts dropped. */
export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, '');
}

function normalizeForHash(value: string): string {
  return value.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}
