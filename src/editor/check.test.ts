import { describe, expect, it } from 'vitest';
import { CONTENT_URL, minimalRawContent } from '../test/fixtures';
import { checkDraft, withPreviewImages } from './check';
import { toDraft, type Draft } from './draft';

function draftOf(data: unknown): Draft {
  const result = toDraft(data);
  if (!('draft' in result)) throw new Error(result.problems.join('\n'));
  return result.draft;
}

describe('checkDraft', () => {
  it('gives the content as the wall would show it', () => {
    const result = checkDraft(draftOf(minimalRawContent()), CONTENT_URL);

    expect(result).toHaveProperty('content.site.title', 'Test Site');
  });

  it('lists problems in the same words the wall uses', () => {
    const content = minimalRawContent();
    content.site.title = '';
    content.songs[0]!.year = 98;

    const result = checkDraft(draftOf(content), CONTENT_URL);

    expect(result).toEqual({
      problems: [
        'Site settings › "title": must not be empty',
        'Song 1 ("Song One" by Artist One) › "year": must be a four-digit year, like 1998',
      ],
    });
  });

  it('reports the same lyric twice in a song, as the wall would', () => {
    const content = minimalRawContent();
    content.songs[0]!.lyrics.push({ text: 'first line\nsecond line' });

    const result = checkDraft(draftOf(content), CONTENT_URL);

    expect(result).toHaveProperty('problems');
  });
});

describe('withPreviewImages', () => {
  it('shows picked images from where the browser has them, and others from the site', () => {
    const content = minimalRawContent();
    content.songs[0]!.cover = 'covers/new.png';
    content.stickers = [{ src: 'stickers/on-site.png', alt: '' }];
    content.photos = [{ src: 'photos/new.jpg', alt: '' }];
    const result = checkDraft(draftOf(content), CONTENT_URL);
    if (!('content' in result)) throw new Error('expected valid content');
    const picked = new Map([
      [new URL('covers/new.png', CONTENT_URL).href, 'blob:cover'],
      [new URL('photos/new.jpg', CONTENT_URL).href, 'blob:photo'],
    ]);

    const shown = withPreviewImages(result.content, (url) => picked.get(url));

    expect(shown.lyrics[0]!.song.coverUrl).toBe('blob:cover');
    expect(shown.photos[0]!.url).toBe('blob:photo');
    expect(shown.stickers[0]!.url).toBe(new URL('stickers/on-site.png', CONTENT_URL).href);
  });

  it('keeps lyrics of one song pointing at one song', () => {
    const content = minimalRawContent();
    content.songs[0]!.lyrics.push({ text: 'another line' });
    const result = checkDraft(draftOf(content), CONTENT_URL);
    if (!('content' in result)) throw new Error('expected valid content');

    const shown = withPreviewImages(result.content, () => undefined);

    expect(shown.lyrics[0]!.song).toBe(shown.lyrics[1]!.song);
  });
});
