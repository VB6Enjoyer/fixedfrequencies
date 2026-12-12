import { describe, expect, it } from 'vitest';
import { NewImages, safeFileName } from './new-images';

function image(name: string): File {
  return new File(['pixels'], name, { type: 'image/png' });
}

describe('safeFileName', () => {
  it.each([
    ['Mañana (live).JPG', 'manana-live.jpg'],
    ['my  album--cover.png', 'my-album-cover.png'],
    ['.hidden.png', 'hidden.png'],
    ['???.webp', 'image.webp'],
    ['no-extension', 'no-extension'],
  ])('turns %s into %s', (name, safe) => {
    expect(safeFileName(name)).toBe(safe);
  });
});

describe('NewImages', () => {
  it('puts a picked image in its folder under a safe name', () => {
    const images = new NewImages();

    expect(images.add('covers', image('Rooms We Left On.png'), new Set())).toBe(
      'covers/rooms-we-left-on.png',
    );
  });

  it('numbers an image whose path is already used, by the content or another picked image', () => {
    const images = new NewImages();
    const taken = new Set(['stickers/star.png']);

    expect(images.add('stickers', image('star.png'), taken)).toBe('stickers/star-2.png');
    expect(images.add('stickers', image('star.png'), taken)).toBe('stickers/star-3.png');
  });

  it('downloads only the picked images still in use', () => {
    const images = new NewImages();
    const kept = images.add('photos', image('kept.png'), new Set());
    images.add('photos', image('replaced.png'), new Set());

    expect([...images.filesFor(['photos/kept.png', 'covers/on-the-site.png']).keys()]).toEqual([
      kept,
    ]);
  });

  it('forgets every picked image when cleared', () => {
    const images = new NewImages();
    const path = images.add('photos', image('me.png'), new Set());

    images.clear();

    expect(images.has(path)).toBe(false);
    expect(images.previewUrl(path)).toBeUndefined();
  });
});
