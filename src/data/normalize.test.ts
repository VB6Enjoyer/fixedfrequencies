import { describe, expect, it } from 'vitest';
import { CONTENT_URL, minimalRawContent } from '../test/fixtures';
import { ContentError } from './content-error';
import { normalizeContent } from './normalize';
import { SITE_DEFAULTS } from './site-defaults';

describe('normalizeContent', () => {
  it('flattens lyrics from every song in file order, each linked to its song', () => {
    const raw = minimalRawContent();
    raw.songs.push({
      title: 'Song Two',
      artist: 'Artist Two',
      lyrics: [{ text: 'a' }, { text: 'b' }],
    });

    const { lyrics } = normalizeContent(raw, CONTENT_URL);

    expect(lyrics.map((lyric) => [lyric.song.title, lyric.text])).toEqual([
      ['Song One', 'first line\nsecond line'],
      ['Song Two', 'a'],
      ['Song Two', 'b'],
    ]);
  });

  it('gives lyrics from the same song the same song object', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics.push({ text: 'another' });

    const { lyrics } = normalizeContent(raw, CONTENT_URL);

    expect(lyrics[0]!.song).toBe(lyrics[1]!.song);
  });

  it('fills in defaults for optional fields', () => {
    const content = normalizeContent(minimalRawContent(), CONTENT_URL);

    expect(content.site.translationLanguage).toBe('en');
    expect(content.site.description).toBe(SITE_DEFAULTS.description);
    expect(content.site.repositoryUrl).toBe(SITE_DEFAULTS.repositoryUrl);
    expect(content.site).not.toHaveProperty('url');
    expect(content.stickers).toEqual([]);
    expect(content.photos).toEqual([]);
    expect(content.lyrics[0]!.tags).toEqual([]);
    expect(content.lyrics[0]!.song.links).toEqual({});
  });

  it('uses the site description, repository and address from the file', () => {
    const raw = minimalRawContent();
    raw.site = {
      ...raw.site,
      description: '  Lyrics I like.  ',
      repository: 'https://github.com/someone/my-wall',
      url: 'https://someone.github.io/my-wall/',
    };

    const { site } = normalizeContent(raw, CONTENT_URL);

    expect(site).toMatchObject({
      description: 'Lyrics I like.',
      repositoryUrl: 'https://github.com/someone/my-wall',
      url: 'https://someone.github.io/my-wall/',
    });
  });

  it('trims surrounding whitespace from lyrics and translations but keeps line breaks', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics[0] = { text: '\n  line one\nline two  \n', translation: ' hi \n there ' };

    const [lyric] = normalizeContent(raw, CONTENT_URL).lyrics;

    expect(lyric!.text).toBe('line one\nline two');
    expect(lyric!.translation).toBe('hi \n there');
  });

  it('keeps paper and ink overrides chosen by the author', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics[0] = { text: 'x', paper: 'receipt', ink: 'typewriter' };

    const [lyric] = normalizeContent(raw, CONTENT_URL).lyrics;

    expect(lyric).toMatchObject({ paper: 'receipt', ink: 'typewriter' });
  });

  it('keeps the file’s order unless the site asks to be shuffled', () => {
    const raw = minimalRawContent();
    expect(normalizeContent(raw, CONTENT_URL).site.shuffle).toBe(false);

    raw.site.shuffle = true;
    expect(normalizeContent(raw, CONTENT_URL).site.shuffle).toBe(true);
  });

  it('puts everything on the wall at once unless the site asks for the drop-in', () => {
    const raw = minimalRawContent();
    expect(normalizeContent(raw, CONTENT_URL).site.dropIn).toBe(false);

    raw.site.dropIn = true;
    expect(normalizeContent(raw, CONTENT_URL).site.dropIn).toBe(true);
  });

  it('leaves hidden lyrics off the site, keeping the rest of their song', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics = [
      { text: 'hidden one', hidden: true },
      { text: 'shown one', hidden: false },
      { text: 'shown two' },
    ];

    const content = normalizeContent(raw, CONTENT_URL);

    expect(content.lyrics.map((lyric) => lyric.text)).toEqual(['shown one', 'shown two']);
  });

  it('leaves a song off the site when all its lyrics are hidden', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics = [{ text: 'gone', hidden: true }];
    raw.songs.push({ title: 'Shown', artist: 'Someone', lyrics: [{ text: 'here' }] });

    const content = normalizeContent(raw, CONTENT_URL);

    expect(content.lyrics.map((lyric) => lyric.song.title)).toEqual(['Shown']);
  });

  it('allows the same words twice when one of them is hidden', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics = [{ text: 'again' }, { text: 'again', hidden: true }];

    expect(normalizeContent(raw, CONTENT_URL).lyrics).toHaveLength(1);
  });

  it('keeps the cover style chosen by the author', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.coverStyle = 'instant-photo';

    const [lyric] = normalizeContent(raw, CONTENT_URL).lyrics;

    expect(lyric!.song.coverStyle).toBe('instant-photo');
  });

  it('resolves cover and sticker paths against the content file URL', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.cover = 'covers/my cover.jpg';
    raw.stickers = [{ src: 'stickers/star.png', alt: 'a star' }];

    const content = normalizeContent(raw, CONTENT_URL);

    expect(content.lyrics[0]!.song.coverUrl).toBe(
      'https://example.test/site/content/covers/my%20cover.jpg',
    );
    expect(content.stickers).toEqual([
      { url: 'https://example.test/site/content/stickers/star.png', alt: 'a star' },
    ]);
  });

  it('resolves photo paths, trims captions and makes prints square unless told otherwise', () => {
    const raw = minimalRawContent();
    raw.photos = [
      { src: 'photos/gig.jpg', alt: 'A crowd', caption: '  Rosario, 2019 ' },
      { src: 'photos/beach.jpg', alt: '', shape: 'landscape' },
    ];

    const content = normalizeContent(raw, CONTENT_URL);

    expect(content.photos).toEqual([
      {
        url: 'https://example.test/site/content/photos/gig.jpg',
        alt: 'A crowd',
        caption: 'Rosario, 2019',
        shape: 'square',
      },
      { url: 'https://example.test/site/content/photos/beach.jpg', alt: '', shape: 'landscape' },
    ]);
  });

  it('rejects the same lyric listed twice, naming the song', () => {
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics.push({ text: 'First line\nsecond   line' });

    expect(() => normalizeContent(raw, CONTENT_URL)).toThrow(ContentError);
    try {
      normalizeContent(raw, CONTENT_URL);
    } catch (error) {
      expect((error as ContentError).problems).toEqual([
        '"Song One" by Artist One: the lyric starting "First line" appears more than once',
      ]);
    }
  });
});
