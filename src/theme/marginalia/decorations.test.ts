import { afterEach, describe, expect, it, vi } from 'vitest';
import { normalizeContent } from '../../data/normalize';
import { COVER_STYLES, type CoverStyle } from '../../data/style-overrides';
import type { Content, RawContent, RawSong } from '../../data/types';
import { CONTENT_URL, minimalRawContent } from '../../test/fixtures';
import { createDecorations, MISSING_IMAGE_CLASS, STAIN_CHANCE } from './decorations';

function song(title: string, lyricCount: number, extra: Partial<RawSong> = {}): RawSong {
  return {
    title,
    artist: 'Artist',
    lyrics: Array.from({ length: lyricCount }, (_, index) => ({ text: `${title} line ${index}` })),
    ...extra,
  };
}

function content(
  songs: RawSong[],
  stickers: RawContent['stickers'] = [],
  photos: RawContent['photos'] = [],
): Content {
  return normalizeContent({ ...minimalRawContent(), songs, stickers, photos }, CONTENT_URL);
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

  it('makes a cover a button for a closer look, named by its album', () => {
    const site = content([song('Song', 1, { cover: 'covers/a.jpg', album: 'The Album' })]);

    const cover = ofType(createDecorations(site), 'cover')[0]!.element;

    expect(cover.getAttribute('role')).toBe('button');
    expect(cover.tabIndex).toBe(0);
    expect(cover.getAttribute('aria-label')).toBe('Look closer at the cover of “The Album”');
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

    expect([...kinds].sort()).toEqual([...COVER_STYLES].sort());
  });

  it.each(COVER_STYLES)('shows every cover as %s when the songs ask for it', (coverStyle) => {
    const songs = Array.from({ length: 30 }, (_, index) =>
      song(`Song ${index}`, 1, { cover: `covers/${index}.jpg`, coverStyle }),
    );

    const kinds = ofType(createDecorations(content(songs)), 'cover').map(
      ({ element }) => element.dataset['kind'],
    );

    expect(new Set(kinds)).toEqual(new Set([coverStyle]));
  });

  it('keeps a cover’s tilt when its style is chosen', () => {
    const tiltFor = (coverStyle?: CoverStyle) =>
      ofType(
        createDecorations(
          content([song('Song', 1, { cover: 'covers/a.jpg', ...(coverStyle && { coverStyle }) })]),
        ),
        'cover',
      )[0]!.tilt;

    const picked = tiltFor();

    for (const coverStyle of COVER_STYLES) expect(tiltFor(coverStyle)).toBe(picked);
  });

  it('writes the album name, or else the song title, under an instant photo', () => {
    const songs = Array.from({ length: 30 }, (_, index) =>
      song(`Song ${index}`, 1, {
        cover: `covers/${index}.jpg`,
        ...(index % 2 === 0 && { album: `Album ${index}` }),
      }),
    );

    const captions = ofType(createDecorations(content(songs)), 'cover')
      .filter(({ element }) => element.dataset['kind'] === 'instant-photo')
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

  it('makes a sticker a button for a closer look, named by its alt text if it has any', () => {
    const site = content([song('Song', 2)], stickers);

    const labels = ofType(createDecorations(site), 'sticker').map(({ element }) =>
      element.getAttribute('aria-label'),
    );

    expect(labels).toEqual([
      'Look closer at a sticker',
      'Look closer at the sticker: A cassette tape',
    ]);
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

describe('createDecorations: photos', () => {
  const photos: NonNullable<RawContent['photos']> = [
    { src: 'photos/gig.jpg', alt: 'A crowd at dusk', caption: 'Rosario, 2019' },
    { src: 'photos/beach.jpg', alt: '', shape: 'landscape' },
  ];

  it('spreads the photos evenly along the wall, offset from the stickers', () => {
    const site = content([song('Song', 10)], [], photos);

    const anchors = ofType(createDecorations(site), 'photo').map((photo) => photo.anchorId);

    expect(anchors).toEqual([site.lyrics[1]!.id, site.lyrics[6]!.id]);
  });

  it('shows each photo as an instant photo with its caption written below', () => {
    const site = content([song('Song', 2)], [], photos);

    const photo = ofType(createDecorations(site), 'photo')[0]!.element;

    expect(photo.querySelector('.decoration__photo img')).not.toBeNull();
    expect(photo.querySelector('.decoration__caption')!.textContent).toBe('Rosario, 2019');
    expect(photo.querySelector('.decoration__tape')).not.toBeNull();
  });

  it('gives the print the shape asked for, square by default', () => {
    const site = content([song('Song', 2)], [], photos);

    const shapes = ofType(createDecorations(site), 'photo').map(
      ({ element }) => element.dataset['shape'],
    );

    expect(shapes).toEqual(['square', 'landscape']);
  });

  it('makes a photo a button for a closer look, named by its alt text or else its caption', () => {
    const site = content([song('Song', 2)], [], photos);

    const [described, decorative] = ofType(createDecorations(site), 'photo').map(
      ({ element }) => element,
    );

    expect(described!.querySelector('img')!.alt).toBe('A crowd at dusk');
    expect(described!.getAttribute('aria-label')).toBe('Look closer at the photo: A crowd at dusk');
    expect(decorative!.getAttribute('role')).toBe('button');
  });

  it('loads photos lazily from the content folder', () => {
    const site = content([song('Song', 2)], [], photos);

    const image = ofType(createDecorations(site), 'photo')[0]!.element.querySelector('img')!;

    expect(image.src).toBe('https://example.test/site/content/photos/gig.jpg');
    expect(image.loading).toBe('lazy');
  });

  it('lies on top of the scraps, like covers and stickers', () => {
    const site = content([song('Song', 2)], [], photos);

    for (const photo of ofType(createDecorations(site), 'photo')) {
      expect(photo.layer).toBe('above');
    }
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
      [
        { src: 'photos/a.jpg', alt: '' },
        { src: 'photos/a.jpg', alt: '' },
      ],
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

  it('shows a smaller size of a cover its host offers one for, keeping the larger for close-ups', () => {
    const front =
      'https://coverartarchive.org/release-group/22a3818f-c9f4-3599-979c-8dfb4d0a9071/front';
    const site = content([song('Song', 1, { cover: front })]);
    const image = ofType(createDecorations(site), 'cover')[0]!.element.querySelector('img')!;

    expect(image.getAttribute('src')).toBe(`${front}-500`);
    expect(image.dataset['closeUpSrc']).toBe(`${front}-1200`);
  });

  it('falls back to the cover link as given when the smaller size fails to load', () => {
    const front =
      'https://coverartarchive.org/release-group/22a3818f-c9f4-3599-979c-8dfb4d0a9071/front';
    const site = content([song('Song', 1, { cover: front })]);
    const cover = ofType(createDecorations(site), 'cover')[0]!.element;
    const image = cover.querySelector('img')!;

    image.dispatchEvent(new Event('error'));

    expect(image.getAttribute('src')).toBe(front);
    expect(image.dataset['closeUpSrc']).toBeUndefined();
    expect(cover.classList.contains(MISSING_IMAGE_CLASS)).toBe(false);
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
