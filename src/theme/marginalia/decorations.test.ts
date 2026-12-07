import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeContent } from '../../data/normalize';
import type { Content, RawContent, RawSong } from '../../data/types';
import { CONTENT_URL, minimalRawContent } from '../../test/fixtures';
import { COVER_KINDS, createDecorations, MISSING_IMAGE_CLASS, STAIN_CHANCE } from './decorations';

function song(title: string, lyricCount: number, extra: Partial<RawSong> = {}): RawSong {
  return {
    title,
    artist: 'Artist',
    lyrics: Array.from({ length: lyricCount }, (_, index) => ({ text: `${title} line ${index}` })),
    ...extra,
  };
}

function content(songs: RawSong[], stickers: RawContent['stickers'] = []): Content {
  return normalizeContent({ ...minimalRawContent(), songs, stickers }, CONTENT_URL);
}

function ofType(decorations: ReturnType<typeof createDecorations>, type: string) {
  return decorations.filter(({ element }) => element.classList.contains(`decoration--${type}`));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createDecorations: album covers', () => {
  it('adds one cover per song that has one, next to its first lyric', () => {
    const site = content([
      song('With Cover', 3, { cover: 'covers/a.jpg', album: 'Album A' }),
      song('No Cover', 2),
    ]);

    const covers = ofType(createDecorations(site), 'cover');

    expect(covers.map((cover) => cover.anchorId)).toEqual([site.lyrics[0]!.id]);
    expect(covers[0]!.layer).toBe('above');
  });

  it('shows the cover image from the content folder, loaded lazily', () => {
    const site = content([song('Song', 1, { cover: 'covers/a.jpg' })]);

    const image = ofType(createDecorations(site), 'cover')[0]!.element.querySelector('img')!;

    expect(image.src).toBe('https://example.test/site/content/covers/a.jpg');
    expect(image.loading).toBe('lazy');
  });

  it('hides covers from screen readers, since the scrap already names the song', () => {
    const site = content([song('Song', 1, { cover: 'covers/a.jpg' })]);

    const cover = ofType(createDecorations(site), 'cover')[0]!.element;

    expect(cover.getAttribute('aria-hidden')).toBe('true');
    expect(cover.querySelector('img')!.alt).toBe('');
  });

  it('uses both instant photos and magazine cut-outs across many songs', () => {
    const songs = Array.from({ length: 30 }, (_, index) =>
      song(`Song ${index}`, 1, { cover: `covers/${index}.jpg` }),
    );

    const kinds = new Set(
      ofType(createDecorations(content(songs)), 'cover').map(
        ({ element }) => element.dataset['kind'],
      ),
    );

    expect([...kinds].sort()).toEqual([...COVER_KINDS].sort());
  });

  it('writes the album name, or else the song title, under an instant photo', () => {
    const songs = Array.from({ length: 30 }, (_, index) =>
      song(`Song ${index}`, 1, {
        cover: `covers/${index}.jpg`,
        ...(index % 2 === 0 && { album: `Album ${index}` }),
      }),
    );

    const captions = ofType(createDecorations(content(songs)), 'cover')
      .filter(({ element }) => element.dataset['kind'] === 'instant')
      .map(({ element }) => element.querySelector('.decoration__caption')!.textContent);

    expect(captions.length).toBeGreaterThan(0);
    for (const caption of captions) {
      expect(caption).toMatch(/^(Album|Song) \d+$/);
    }
  });
});

describe('createDecorations: stickers', () => {
  const stickers = [
    { src: 'stickers/star.png', alt: '' },
    { src: 'stickers/cassette.png', alt: 'A cassette tape' },
  ];

  it('spreads the stickers evenly along the wall', () => {
    const site = content([song('Song', 10)], stickers);

    const anchors = ofType(createDecorations(site), 'sticker').map((sticker) => sticker.anchorId);

    expect(anchors).toEqual([site.lyrics[2]!.id, site.lyrics[7]!.id]);
  });

  it('can put several stickers by one scrap when there are more stickers than lyrics', () => {
    const site = content([song('Song', 1)], stickers);

    expect(ofType(createDecorations(site), 'sticker')).toHaveLength(2);
  });

  it('describes a sticker to screen readers with its alt text', () => {
    const site = content([song('Song', 2)], stickers);

    const sticker = ofType(createDecorations(site), 'sticker')[1]!.element;

    expect(sticker.querySelector('img')!.alt).toBe('A cassette tape');
    expect(sticker.hasAttribute('aria-hidden')).toBe(false);
  });

  it('hides a sticker with empty alt text from screen readers', () => {
    const site = content([song('Song', 2)], stickers);

    const sticker = ofType(createDecorations(site), 'sticker')[0]!.element;

    expect(sticker.getAttribute('aria-hidden')).toBe('true');
  });

  it('loads sticker images lazily from the content folder', () => {
    const site = content([song('Song', 2)], stickers);

    const image = ofType(createDecorations(site), 'sticker')[0]!.element.querySelector('img')!;

    expect(image.src).toBe('https://example.test/site/content/stickers/star.png');
    expect(image.loading).toBe('lazy');
  });

  it('gives each sticker its own id, even when the same image is used twice', () => {
    const site = content([song('Song', 3)], [stickers[0]!, stickers[0]!]);

    const ids = ofType(createDecorations(site), 'sticker').map((sticker) => sticker.id);

    expect(new Set(ids).size).toBe(2);
  });
});

describe('createDecorations: coffee rings', () => {
  const manyLyrics = () => content([song('Song', 100)]);

  it('leaves a coffee ring beside roughly the expected share of scraps', () => {
    const stains = ofType(createDecorations(manyLyrics()), 'stain');

    expect(stains.length / 100).toBeGreaterThan(STAIN_CHANCE - 0.15);
    expect(stains.length / 100).toBeLessThan(STAIN_CHANCE + 0.15);
  });

  it('puts coffee rings under everything and hides them from screen readers', () => {
    for (const stain of ofType(createDecorations(manyLyrics()), 'stain')) {
      expect(stain.layer).toBe('below');
      expect(stain.element.getAttribute('aria-hidden')).toBe('true');
    }
  });
});

describe('createDecorations', () => {
  it('gives every decoration a unique id', () => {
    const site = content(
      [song('A', 20, { cover: 'covers/a.jpg' }), song('B', 20, { cover: 'covers/b.jpg' })],
      [{ src: 'stickers/star.png', alt: '' }],
    );

    const ids = createDecorations(site).map((decoration) => decoration.id);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('creates the same decorations, looks and tilts on every visit', () => {
    const site = () =>
      content([song('A', 20, { cover: 'covers/a.jpg' })], [{ src: 'stickers/star.png', alt: '' }]);
    const snapshotOf = (decorations: ReturnType<typeof createDecorations>) =>
      decorations.map(({ element, ...rest }) => ({ ...rest, html: element.outerHTML }));

    expect(snapshotOf(createDecorations(site()))).toEqual(snapshotOf(createDecorations(site())));
  });

  it('marks a decoration whose image fails to load and says which file to fix', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const site = content([song('Song', 1)], [{ src: 'stickers/missing.png', alt: '' }]);
    const sticker = ofType(createDecorations(site), 'sticker')[0]!.element;

    sticker.querySelector('img')!.dispatchEvent(new Event('error'));

    expect(sticker.classList.contains(MISSING_IMAGE_CLASS)).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('stickers/missing.png'));
  });
});
