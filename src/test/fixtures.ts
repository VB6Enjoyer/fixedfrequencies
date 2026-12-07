import type { RawContent } from '../data/types';

/** Smallest content file that passes validation. Tests copy and break it as needed. */
export function minimalRawContent(): RawContent {
  return {
    site: { title: 'Test Site' },
    songs: [
      {
        title: 'Song One',
        artist: 'Artist One',
        lyrics: [{ text: 'first line\nsecond line' }],
      },
    ],
  };
}

export const CONTENT_URL = new URL('https://example.test/site/content/content.json');
