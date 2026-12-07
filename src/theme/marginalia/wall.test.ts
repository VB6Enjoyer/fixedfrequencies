import { describe, expect, it } from 'vitest';
import { normalizeContent } from '../../data/normalize';
import { CONTENT_URL, minimalRawContent } from '../../test/fixtures';
import { renderMarginalia } from './wall';

function contentWithLyrics(...texts: string[]) {
  const raw = minimalRawContent();
  raw.songs[0]!.lyrics = texts.map((text) => ({ text }));
  return normalizeContent(raw, CONTENT_URL);
}

describe('renderMarginalia', () => {
  it('renders one scrap per lyric, in content order', () => {
    const root = document.createElement('div');
    const content = contentWithLyrics('one', 'two', 'three');

    renderMarginalia(root, content);

    expect([...root.querySelectorAll('.scrap')].map((scrap) => scrap.id)).toEqual(
      content.lyrics.map((lyric) => lyric.id),
    );
  });

  it('shows the site title as the page heading and browser tab title', () => {
    const root = document.createElement('div');

    renderMarginalia(root, contentWithLyrics('one'));

    expect(root.querySelector('header > h1')?.textContent).toBe('Test Site');
    expect(document.title).toBe('Test Site');
  });

  it('includes the SVG filters the scraps reference', () => {
    const root = document.createElement('div');

    renderMarginalia(root, contentWithLyrics('one'));

    const scrap = root.querySelector<HTMLElement>('.scrap')!;
    const filterId = /url\(#(.+)\)/.exec(scrap.style.getPropertyValue('--paper-filter'))![1]!;
    expect(root.querySelector(`filter[id="${filterId}"]`)).not.toBeNull();
  });

  it('puts the lyrics on a decorative desk hidden from assistive technology', () => {
    const root = document.createElement('div');

    renderMarginalia(root, contentWithLyrics('one'))();

    expect(root.querySelector('.desk')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('puts stains under all the paper and each cover or sticker right after its scrap', () => {
    const raw = minimalRawContent();
    raw.songs = Array.from({ length: 12 }, (_, index) => ({
      title: `Song ${index}`,
      artist: 'Artist',
      cover: `covers/${index}.jpg`,
      lyrics: [{ text: `lyric ${index}` }],
    }));
    raw.stickers = [{ src: 'stickers/star.png', alt: '' }];
    const root = document.createElement('div');

    renderMarginalia(root, normalizeContent(raw, CONTENT_URL))();

    const wall = [...root.querySelector('.wall')!.children];
    const kind = (element: Element) =>
      element.classList.contains('scrap')
        ? 'scrap'
        : element.className.replace('decoration decoration--', '');
    const sequence = `${wall.map(kind).join(' ')} `;
    // Some stains first, then every scrap followed by its cover, with the sticker in there too.
    expect(sequence).toMatch(/^(stain )+(scrap cover (sticker )?)+$/);
    expect(sequence.match(/sticker/g)).toHaveLength(1);
  });

  it('renders the same styles on every visit', () => {
    const first = document.createElement('div');
    const second = document.createElement('div');
    const content = contentWithLyrics('one', 'two');

    renderMarginalia(first, content)();
    renderMarginalia(second, content)();

    expect(second.innerHTML).toBe(first.innerHTML);
  });
});
