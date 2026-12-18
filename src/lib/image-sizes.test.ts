import { describe, expect, it } from 'vitest';
import { imageSizes } from './image-sizes';

const RELEASE_GROUP =
  'https://coverartarchive.org/release-group/22a3818f-c9f4-3599-979c-8dfb4d0a9071';
const RELEASE = 'https://coverartarchive.org/release/76df3287-6cda-33eb-8e9a-044b5e15ffdd';
const QOBUZ = 'https://static.qobuz.com/images/covers/ob/cj/ljzy2xbw5cjob';

describe('imageSizes', () => {
  it('shows a Cover Art Archive front cover at 500 pixels and holds it up at 1200', () => {
    expect(imageSizes(`${RELEASE_GROUP}/front`)).toEqual({
      wall: `${RELEASE_GROUP}/front-500`,
      closeUp: `${RELEASE_GROUP}/front-1200`,
    });
  });

  it('does the same for a release, not only a release group', () => {
    expect(imageSizes(`${RELEASE}/front`)).toEqual({
      wall: `${RELEASE}/front-500`,
      closeUp: `${RELEASE}/front-1200`,
    });
  });

  it('keeps a Cover Art Archive size the author picked', () => {
    const url = `${RELEASE_GROUP}/front-250`;
    expect(imageSizes(url)).toEqual({ wall: url, closeUp: url });
  });

  it('shows an original-size Qobuz cover at 600 pixels and holds up the original', () => {
    expect(imageSizes(`${QOBUZ}_org.jpg`)).toEqual({
      wall: `${QOBUZ}_600.jpg`,
      closeUp: `${QOBUZ}_org.jpg`,
    });
    expect(imageSizes(`${QOBUZ}_max.jpg`)).toEqual({
      wall: `${QOBUZ}_600.jpg`,
      closeUp: `${QOBUZ}_max.jpg`,
    });
  });

  it('leaves other links and files as they are', () => {
    for (const url of [
      'covers/areia.svg',
      'https://example.com/front',
      'https://static.qobuz.com/images/covers/ob/cj/ljzy2xbw5cjob_230.jpg',
    ]) {
      expect(imageSizes(url)).toEqual({ wall: url, closeUp: url });
    }
  });
});
