import { describe, expect, it } from 'vitest';
import shippedContent from '../../public/content/content.json';
import { CONTENT_URL } from '../test/fixtures';
import { normalizeContent } from './normalize';
import { validateContent } from './validate';

// Guards the shipped content.json, so a broken edit fails CI and the deploy instead of the
// live site. Forks edit this file freely, so the tests only rely on what the schema
// promises: read through the validator, never through the shape of today's file.
const content = (): unknown => shippedContent;

describe('public/content/content.json', () => {
  it('is valid and normalizes without errors', () => {
    const normalized = normalizeContent(validateContent(content()), CONTENT_URL);

    expect(normalized.lyrics.length).toBeGreaterThan(0);
  });

  it('only names content-folder images that exist there', () => {
    const raw = validateContent(content());
    // Keys only: the lazy glob lists the files without loading them.
    const shippedFiles = new Set(
      Object.keys(import.meta.glob('../../public/content/**/*')).map((path) =>
        path.replace('../../public/content/', ''),
      ),
    );
    const images = [
      ...raw.songs.flatMap((song) => song.cover ?? []),
      ...(raw.stickers ?? []).map((sticker) => sticker.src),
      ...(raw.photos ?? []).map((photo) => photo.src),
    ];

    // Links to other sites can't be checked here; the console names any that fail to load.
    const local = images.filter((image) => !image.startsWith('https://'));
    const missing = local.filter((image) => !shippedFiles.has(image));
    expect(missing, 'These images are named in content.json but not in public/content/').toEqual(
      [],
    );
  });
});
