import { describe, expect, it } from 'vitest';
import schema from './content.schema.json';
import { COVER_STYLES, INK_TYPES, PAPER_TYPES, PHOTO_SHAPES } from './style-overrides';

describe('style override lists', () => {
  const lyricProperties = schema.definitions.lyric.properties;

  it('match the paper values accepted by the content schema', () => {
    expect(lyricProperties.paper.enum).toEqual([...PAPER_TYPES]);
  });

  it('match the ink values accepted by the content schema', () => {
    expect(lyricProperties.ink.enum).toEqual([...INK_TYPES]);
  });

  it('match the cover styles accepted by the content schema', () => {
    expect(schema.definitions.song.properties.coverStyle.enum).toEqual([...COVER_STYLES]);
  });

  it('match the photo shapes accepted by the content schema', () => {
    expect(schema.definitions.photo.properties.shape.enum).toEqual([...PHOTO_SHAPES]);
  });
});
