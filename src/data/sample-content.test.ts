import { describe, expect, it } from 'vitest';
import sampleContent from '../../public/content/content.json';
import { CONTENT_URL } from '../test/fixtures';
import { normalizeContent } from './normalize';
import { validateContent } from './validate';

// Guards the shipped content.json, so a broken edit fails CI instead of the live site.
describe('public/content/content.json', () => {
  it('is valid and normalizes without errors', () => {
    const content = normalizeContent(validateContent(sampleContent), CONTENT_URL);

    expect(content.lyrics.length).toBeGreaterThan(0);
  });

  it('only names images that exist in the content folder', () => {
    // Keys only: the lazy glob lists the files without loading them.
    const shippedFiles = new Set(
      Object.keys(import.meta.glob('../../public/content/**/*')).map((path) =>
        path.replace('../../public/content/', ''),
      ),
    );
    const images = [
      ...sampleContent.songs.flatMap((song) => ('cover' in song ? [song.cover] : [])),
      ...sampleContent.stickers.map((sticker) => sticker.src),
    ];

    expect(images.length).toBeGreaterThan(0);
    expect(images.filter((image) => !shippedFiles.has(image))).toEqual([]);
  });
});
