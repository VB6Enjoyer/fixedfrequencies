import { describe, expect, it } from 'vitest';
import { minimalRawContent } from '../test/fixtures';
import { ContentError } from './content-error';
import { describeLocation, validateContent } from './validate';

function problemsFor(data: unknown): readonly string[] {
  try {
    validateContent(data);
  } catch (error) {
    if (error instanceof ContentError) return error.problems;
    throw error;
  }
  throw new Error('Expected validation to fail');
}

describe('validateContent', () => {
  it('accepts the minimal valid content', () => {
    const content = minimalRawContent();
    expect(validateContent(content)).toBe(content);
  });

  it('accepts every optional field', () => {
    const content = minimalRawContent();
    content.site.translationLanguage = 'en';
    content.site.description = 'Lyrics I like.';
    content.site.repository = 'https://github.com/someone/my-wall';
    content.site.url = 'https://someone.github.io/my-wall/';
    content.stickers = [{ src: 'stickers/star.png', alt: '' }];
    content.photos = [
      { src: 'photos/gig.jpg', alt: 'A crowd', caption: 'Rosario', shape: 'portrait' },
    ];
    content.songs[0] = {
      title: 'Full',
      artist: 'Everything',
      album: 'All Fields',
      year: 1999,
      cover: 'covers/my cover.jpg',
      links: { spotify: 'https://open.spotify.com/track/abc', youtube: 'https://youtu.be/xyz' },
      lyrics: [{ text: 'hola', lang: 'es', translation: 'hello', tags: ['a', 'b'], hidden: false }],
    };
    expect(() => validateContent(content)).not.toThrow();
  });

  it('names the photo and the accepted shapes when a shape is misspelled', () => {
    const content = minimalRawContent();
    content.photos = [
      { src: 'photos/a.jpg', alt: '' },
      { src: 'photos/b.jpg', alt: '', shape: 'round' as 'square' },
    ];
    expect(problemsFor(content)).toEqual([
      'Photo 2 › "shape": must be one of: square, portrait, landscape',
    ]);
  });

  it('requires alt text on a photo, and a content-folder path or https link', () => {
    const content = minimalRawContent();
    content.photos = [{ src: 'http://example.com/a.jpg' } as { src: string; alt: string }];
    expect(problemsFor(content)).toEqual([
      'Photo 1: is missing "alt"',
      'Photo 1 › "src": must be a file path inside the content folder, like "covers/album.jpg", or a full link starting with https://',
    ]);
  });

  it('rejects a site description with no text', () => {
    const content = minimalRawContent();
    content.site.description = '   ';
    expect(problemsFor(content)).toEqual(['Site settings › "description": must contain some text']);
  });

  it.each(['repository', 'url'] as const)('requires the site %s to be an https link', (field) => {
    const content = minimalRawContent();
    content.site[field] = 'http://example.com/';
    expect(problemsFor(content)).toEqual([
      `Site settings › "${field}": must be a full link starting with https://`,
    ]);
  });

  it('accepts a $schema field so editors can find the schema', () => {
    expect(() =>
      validateContent({ $schema: '../../src/data/content.schema.json', ...minimalRawContent() }),
    ).not.toThrow();
  });

  it('names the song and the missing field when a required field is absent', () => {
    const content = minimalRawContent() as unknown as { songs: Record<string, unknown>[] };
    delete content.songs[0]!['artist'];
    expect(problemsFor(content)).toEqual(['Song 1 ("Song One"): is missing "artist"']);
  });

  it('flags misspelled field names as unknown', () => {
    const content = minimalRawContent();
    Object.assign(content.songs[0]!, { titel: 'typo' });
    expect(problemsFor(content)).toEqual([
      'Song 1 ("Song One" by Artist One): has an unknown field "titel" (check the spelling)',
    ]);
  });

  it('points at the exact lyric when its text is blank', () => {
    const content = minimalRawContent();
    content.songs[0]!.lyrics.push({ text: '   ' });
    expect(problemsFor(content)).toEqual([
      'Song 1 ("Song One" by Artist One) › lyric 2 › "text": must contain some text',
    ]);
  });

  it.each(['http://open.spotify.com/x', 'javascript:alert(1)', 'open.spotify.com/x', 'https://'])(
    'rejects %s as a listening link',
    (link) => {
      const content = minimalRawContent();
      content.songs[0]!.links = { spotify: link };
      expect(problemsFor(content)).toEqual([
        'Song 1 ("Song One" by Artist One) › "links" › "spotify": must be a full link starting with https://',
      ]);
    },
  );

  it.each([
    'http://example.com/a.jpg',
    '/covers/a.jpg',
    '//cdn.test/a.jpg',
    'data:image/png;base64,xx',
    'https://no-dot/a.jpg',
  ])('rejects %s as a cover: images are content-folder paths or https links', (cover) => {
    const content = minimalRawContent();
    content.songs[0]!.cover = cover;
    expect(problemsFor(content)[0]).toMatch(
      /"cover": must be a file path inside the content folder, like "covers\/album.jpg", or a full link starting with https:\/\//,
    );
  });

  it.each([
    'covers/album.jpg',
    'https://coverartarchive.org/release/76df3287-6cda-33eb-8e9a-044b5e15ffdd/front-500',
  ])('accepts %s as a cover, sticker or photo', (cover) => {
    const content = minimalRawContent();
    content.songs[0]!.cover = cover;
    content.stickers = [{ src: cover, alt: '' }];
    content.photos = [{ src: cover, alt: '' }];
    expect(validateContent(content)).toBe(content);
  });

  it('rejects malformed language codes', () => {
    const content = minimalRawContent();
    content.songs[0]!.lyrics[0]!.lang = 'Spanish';
    expect(problemsFor(content)[0]).toMatch(/"lang": must be a language code/);
  });

  it('lists the allowed values when a paper override is misspelled', () => {
    const content = minimalRawContent() as unknown as {
      songs: { lyrics: Record<string, unknown>[] }[];
    };
    content.songs[0]!.lyrics[0]!['paper'] = 'napkin';
    expect(problemsFor(content)).toEqual([
      'Song 1 ("Song One" by Artist One) › lyric 1 › "paper": must be one of: notebook, aged, kraft, index-card, sticky-note, receipt',
    ]);
  });

  it('explains that a lyric is hidden with true or false', () => {
    const content = minimalRawContent() as unknown as {
      songs: { lyrics: Record<string, unknown>[] }[];
    };
    content.songs[0]!.lyrics[0]!['hidden'] = 'yes';
    expect(problemsFor(content)).toEqual([
      'Song 1 ("Song One" by Artist One) › lyric 1 › "hidden": must be true or false',
    ]);
  });

  it('lists the allowed values when a cover style is misspelled', () => {
    const content = minimalRawContent() as unknown as { songs: Record<string, unknown>[] };
    content.songs[0]!['coverStyle'] = 'polaroid';
    expect(problemsFor(content)).toEqual([
      'Song 1 ("Song One" by Artist One) › "coverStyle": must be one of: instant-photo, magazine-cutout',
    ]);
  });

  it('explains that the year must be a four-digit number', () => {
    const content = minimalRawContent() as unknown as { songs: Record<string, unknown>[] };
    content.songs[0]!['year'] = '1998';
    expect(problemsFor(content)[0]).toMatch(/"year": must be a four-digit year/);
  });

  it('requires at least one song', () => {
    const content = minimalRawContent();
    content.songs = [];
    expect(problemsFor(content)).toEqual(['"songs": must have at least 1 entry']);
  });

  it('requires at least one lyric per song', () => {
    const content = minimalRawContent();
    content.songs[0]!.lyrics = [];
    expect(problemsFor(content)).toEqual([
      'Song 1 ("Song One" by Artist One) › "lyrics": must have at least 1 entry',
    ]);
  });

  it('rejects duplicate tags on a lyric', () => {
    const content = minimalRawContent();
    content.songs[0]!.lyrics[0]!.tags = ['night', 'night'];
    expect(problemsFor(content)[0]).toMatch(/"tags": has duplicate entries/);
  });

  it('describes wrong types in plain words', () => {
    const content = minimalRawContent() as unknown as Record<string, unknown>;
    content['songs'] = 'not a list';
    expect(problemsFor(content)).toEqual(['"songs": must be a list in [ ]']);
  });

  it('rejects a file that is not an object', () => {
    expect(problemsFor([])).toEqual(['The content file: must be a group of fields in { }']);
  });

  it('reports every problem at once instead of stopping at the first', () => {
    const content = minimalRawContent() as unknown as Record<string, unknown>;
    delete content['site'];
    (content['songs'] as Record<string, unknown>[])[0]!['year'] = 12;
    expect(problemsFor(content)).toHaveLength(2);
  });
});

describe('describeLocation', () => {
  it('labels site settings', () => {
    expect(describeLocation('/site/title', {})).toBe('Site settings › "title"');
  });

  it('falls back to the song number when the song has no usable title', () => {
    expect(describeLocation('/songs/0/artist', { songs: [{ title: '' }] })).toBe(
      'Song 1 › "artist"',
    );
  });

  it('labels stickers by position', () => {
    expect(describeLocation('/stickers/2/src', {})).toBe('Sticker 3 › "src"');
  });

  it('decodes escaped JSON pointer tokens', () => {
    expect(describeLocation('/a~1b/c~0d', {})).toBe('"a/b" › "c~d"');
  });
});
