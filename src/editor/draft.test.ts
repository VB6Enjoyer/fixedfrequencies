import { describe, expect, it } from 'vitest';
import { minimalRawContent } from '../test/fixtures';
import {
  createEmptyDraft,
  duplicateSong,
  imagePaths,
  moveItem,
  setLink,
  setFlag,
  setOptionalText,
  setTags,
  setYear,
  tagsText,
  toDraft,
  type Draft,
  type Entry,
} from './draft';

function draftOf(data: unknown): Draft {
  const result = toDraft(data);
  if (!('draft' in result)) throw new Error(result.problems.join('\n'));
  return result.draft;
}

describe('toDraft', () => {
  it('starts missing sticker and photo lists empty', () => {
    const draft = draftOf(minimalRawContent());

    expect(draft.stickers).toEqual([]);
    expect(draft.photos).toEqual([]);
  });

  it('copies the data, so editing never changes what was loaded', () => {
    const data = minimalRawContent();
    const draft = draftOf(data);

    draft.songs[0]!.lyrics[0]!['text'] = 'changed';

    expect(data.songs[0]!.lyrics[0]!.text).toBe('first line\nsecond line');
  });

  it('accepts content that breaks the rules, so it can be fixed here', () => {
    const result = toDraft({ site: { title: '' }, songs: [{ year: 'soon', lyrics: [] }] });

    expect(result).toHaveProperty('draft');
  });

  it('keeps fields it doesn’t know, so the checks can point them out', () => {
    const draft = draftOf({ site: { title: 't', titel: 'typo' }, songs: [] });

    expect(draft.site['titel']).toBe('typo');
  });

  it.each([
    ['a list', [], 'The file must be a group of fields in { }, like the sample content.json.'],
    ['text', 'hello', 'The file must be a group of fields in { }, like the sample content.json.'],
    ['songs that are not a list', { site: {}, songs: {} }, '"songs" must be a list in [ ].'],
    [
      'lyrics that are not a list',
      { site: {}, songs: [{ lyrics: 'la la' }] },
      'Song 1 › "lyrics" must be a list in [ ].',
    ],
    [
      'a sticker that is not a group of fields',
      { site: {}, songs: [], stickers: ['star.png'] },
      'Every item in "stickers" must be a group of fields in { }.',
    ],
    [
      'site settings that are not a group',
      { site: 'mine', songs: [] },
      '"site" must be a group of fields in { }.',
    ],
  ])('refuses %s, saying why', (_, data, problem) => {
    expect(toDraft(data)).toEqual({ problems: [problem] });
  });
});

describe('createEmptyDraft', () => {
  it('starts with one empty song to fill in, pointing at the schema', () => {
    const draft = createEmptyDraft();

    expect(draft['$schema']).toBe('../../src/data/content.schema.json');
    expect(draft.songs).toEqual([{ title: '', artist: '', lyrics: [{ text: '' }] }]);
  });
});

describe('field setters', () => {
  it('leaves an optional field out once it is emptied', () => {
    const song: Entry = { album: 'Old' };

    setOptionalText(song, 'album', '');

    expect(song).toEqual({});
  });

  it('stores a year of digits as a number', () => {
    const song: Entry = {};

    setYear(song, ' 1998 ');

    expect(song['year']).toBe(1998);
  });

  it('keeps a year that is not a number as typed, for the checks to explain', () => {
    const song: Entry = {};

    setYear(song, '98ish');

    expect(song['year']).toBe('98ish');
  });

  it('reads tags from a comma-separated list, ignoring blanks', () => {
    const lyric: Entry = {};

    setTags(lyric, ' home, , radio ,');

    expect(lyric['tags']).toEqual(['home', 'radio']);
    expect(tagsText(lyric)).toBe('home, radio');
  });

  it('leaves tags out when none are left', () => {
    const lyric: Entry = { tags: ['home'] };

    setTags(lyric, ' , ');

    expect(lyric).toEqual({});
  });

  it('writes a flag as true when it is on, and leaves it out when it is off', () => {
    const lyric: Entry = {};

    setFlag(lyric, 'hidden', true);
    expect(lyric).toEqual({ hidden: true });

    setFlag(lyric, 'hidden', false);
    expect(lyric).toEqual({});
  });

  it('leaves the links out once both are emptied', () => {
    const song: Entry = {};

    setLink(song, 'spotify', 'https://open.spotify.com/track/1');
    expect(song['links']).toEqual({ spotify: 'https://open.spotify.com/track/1' });

    setLink(song, 'spotify', '');
    expect(song).toEqual({});
  });
});

describe('imagePaths', () => {
  it('lists every cover, sticker and photo in use', () => {
    const draft = draftOf({
      site: { title: 't' },
      songs: [
        { title: 's', artist: 'a', cover: 'covers/a.jpg', lyrics: [] },
        { title: 's', artist: 'a', cover: '', lyrics: [] },
      ],
      stickers: [{ src: 'stickers/star.png', alt: '' }],
      photos: [{ src: 'photos/me.jpg', alt: '' }],
    });

    expect([...imagePaths(draft)]).toEqual(['covers/a.jpg', 'stickers/star.png', 'photos/me.jpg']);
  });
});

describe('duplicateSong', () => {
  it('copies the song and its lyrics, titled as a copy, leaving the original alone', () => {
    const song = { title: 'Rain', artist: 'Someone', lyrics: [{ text: 'drip', tags: ['wet'] }] };

    const copy = duplicateSong(song);
    copy.lyrics[0]!['text'] = 'changed';

    expect(copy['title']).toBe('Rain (copy)');
    expect(copy['artist']).toBe('Someone');
    expect(song.lyrics[0]!.text).toBe('drip');
  });
});

describe('moveItem', () => {
  it('moves an item to a new position', () => {
    const list = ['a', 'b', 'c'];

    moveItem(list, 0, 2);

    expect(list).toEqual(['b', 'c', 'a']);
  });

  it('ignores moves past either end', () => {
    const list = ['a', 'b'];

    moveItem(list, 0, -1);
    moveItem(list, 1, 2);

    expect(list).toEqual(['a', 'b']);
  });
});
