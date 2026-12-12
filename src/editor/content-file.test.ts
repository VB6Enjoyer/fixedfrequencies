import * as prettier from 'prettier';
import { describe, expect, it } from 'vitest';
import shippedContent from '../../public/content/content.json';
import { serializeContent, toContentData } from './content-file';
import { createEmptyDraft, toDraft, type Draft } from './draft';

// Prettier reads the repository's settings for the file the editor writes.
const SAMPLE_FILE = 'public/content/content.json';

function draftOf(data: unknown): Draft {
  const result = toDraft(data);
  if (!('draft' in result)) throw new Error(result.problems.join('\n'));
  return result.draft;
}

async function prettierFormatted(text: string): Promise<string> {
  const options = await prettier.resolveConfig(SAMPLE_FILE);
  return prettier.format(text, { ...options, filepath: SAMPLE_FILE });
}

/** A lyric whose tag list makes the `"tags": [...]` line exactly `width` characters long. */
function lyricWithTagLine(width: number): Draft {
  // 10 spaces of indentation, then `"tags": ["` and `"]`.
  const tag = 'x'.repeat(width - 10 - '"tags": [""]'.length);
  return draftOf({
    site: { title: 't' },
    songs: [{ title: 's', artist: 'a', lyrics: [{ text: 'l', tags: [tag] }] }],
  });
}

describe('serializeContent', () => {
  it('writes the shipped content the way Prettier formats it', async () => {
    const text = serializeContent(draftOf(shippedContent));

    expect(text).toBe(await prettierFormatted(text));
  });

  it.each([99, 100, 101, 140])(
    'wraps a %i-character tag line exactly where Prettier would',
    async (width) => {
      const text = serializeContent(lyricWithTagLine(width));

      expect(text).toBe(await prettierFormatted(text));
    },
  );

  it('keeps every lyric, link and setting of the shipped content', () => {
    expect(JSON.parse(serializeContent(draftOf(shippedContent)))).toEqual(shippedContent);
  });

  it('keeps line breaks and accents in lyrics as written', () => {
    const draft = draftOf({
      site: { title: 't' },
      songs: [{ title: 's', artist: 'a', lyrics: [{ text: 'Quedate un rato más,\n"que"' }] }],
    });

    expect(serializeContent(draft)).toContain('"text": "Quedate un rato más,\\n\\"que\\""');
  });

  it('ends the file with a newline', () => {
    expect(serializeContent(createEmptyDraft()).endsWith('}\n')).toBe(true);
  });
});

describe('toContentData', () => {
  it('puts fields in the usual order, whatever order they were added in', () => {
    const draft = draftOf({
      songs: [{ lyrics: [{ ink: 'pencil', text: 'l' }], year: 1998, artist: 'a', title: 's' }],
      site: { url: 'https://x.example/', title: 't' },
    });

    const data = toContentData(draft);
    const song = (data['songs'] as Record<string, unknown>[])[0]!;

    expect(Object.keys(data)).toEqual(['site', 'songs']);
    expect(Object.keys(data['site'] as object)).toEqual(['title', 'url']);
    expect(Object.keys(song)).toEqual(['title', 'artist', 'year', 'lyrics']);
  });

  it('keeps unknown fields, after the known ones, so the checks can point them out', () => {
    const draft = draftOf({ site: { titel: 'typo', title: 't' }, songs: [] });

    expect(Object.keys(toContentData(draft)['site'] as object)).toEqual(['title', 'titel']);
  });

  it('leaves out sticker and photo lists that are empty', () => {
    const data = toContentData(createEmptyDraft());

    expect(data).not.toHaveProperty('stickers');
    expect(data).not.toHaveProperty('photos');
  });
});
