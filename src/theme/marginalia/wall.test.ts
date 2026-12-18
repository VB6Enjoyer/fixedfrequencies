import { describe, expect, it, vi } from 'vitest';
import { normalizeContent } from '../../data/normalize';
import { CONTENT_URL, minimalRawContent } from '../../test/fixtures';
import { ABOUT_ID, LYRICS_CREDIT } from './about';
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

    expect([...root.querySelectorAll('figure.scrap')].map((scrap) => scrap.id)).toEqual(
      content.lyrics.map((lyric) => lyric.id),
    );
  });

  it('shows every scrap and picture straight away unless the site asks for the drop-in', () => {
    const root = document.createElement('div');

    renderMarginalia(root, contentWithLyrics('one', 'two'));

    expect(root.querySelectorAll('.is-unplaced')).toHaveLength(0);
  });

  it('holds scraps back to drop them in as they scroll into view when the site asks', () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    const root = document.createElement('div');
    const raw = minimalRawContent();
    raw.site.dropIn = true;

    renderMarginalia(root, normalizeContent(raw, CONTENT_URL));

    expect(root.querySelectorAll('figure.scrap.is-unplaced').length).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });

  it('has no tag filter unless the site asks for one', () => {
    const root = document.createElement('div');

    renderMarginalia(root, contentWithLyrics('one'));

    expect(root.querySelector('.tag-filter')).toBeNull();
  });

  it('redraws the wall without the lyrics whose tags are all unticked', () => {
    const root = document.body.appendChild(document.createElement('div'));
    const raw = minimalRawContent();
    raw.site.tagFilter = true;
    raw.songs[0]!.lyrics = [
      { text: 'at night', tags: ['night'] },
      { text: 'by day', tags: ['day'] },
      { text: 'whenever' },
    ];
    renderMarginalia(root, normalizeContent(raw, CONTENT_URL));
    const scrapTexts = () =>
      [...root.querySelectorAll('figure.scrap:not(.scrap--about) blockquote')].map(
        (quote) => quote.textContent,
      );
    const box = (name: string) =>
      [...root.querySelectorAll<HTMLLabelElement>('.tag-filter label')]
        .find((label) => label.textContent?.trim().startsWith(name))!
        .querySelector('input')!;

    box('night').click();
    expect(scrapTexts()).toEqual(['by day', 'whenever']);
    expect(root.querySelector('.tag-filter [role="status"]')?.textContent).toBe(
      'Showing 2 of 3 lyrics.',
    );

    box('No tag').click();
    expect(scrapTexts()).toEqual(['by day']);
    root.remove();
  });

  it('lists every tag with its number of lyrics, and a box for lyrics with none', () => {
    const root = document.createElement('div');
    const raw = minimalRawContent();
    raw.site.tagFilter = true;
    raw.songs[0]!.lyrics = [
      { text: 'one', tags: ['night', 'radio'] },
      { text: 'two', tags: ['night'] },
      { text: 'three' },
    ];

    renderMarginalia(root, normalizeContent(raw, CONTENT_URL));

    expect(
      [...root.querySelectorAll('.tag-filter label')].map((label) => label.textContent?.trim()),
    ).toEqual(['night (2)', 'radio (1)', 'No tag (1)']);
  });

  it('still shows the about note when every lyric is hidden', () => {
    const root = document.createElement('div');
    const raw = minimalRawContent();
    raw.songs[0]!.lyrics = [{ text: 'hidden', hidden: true }];
    raw.stickers = [{ src: 'stickers/star.png', alt: '' }];

    renderMarginalia(root, normalizeContent(raw, CONTENT_URL));

    expect(root.querySelectorAll('figure.scrap')).toHaveLength(0);
    expect(root.querySelector(`#${ABOUT_ID}`)).not.toBeNull();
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

    const scrap = root.querySelector<HTMLElement>('figure.scrap')!;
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
    const kind = (element: Element) => {
      if (element.id === ABOUT_ID) return 'about';
      if (element.classList.contains('scrap')) return 'scrap';
      return element.className.replace('decoration decoration--', '');
    };
    const sequence = `${wall.map(kind).join(' ')} `;
    // The about note, some stains, then every scrap followed by its cover, with the sticker in
    // there too.
    expect(sequence).toMatch(/^about (stain )+(scrap cover (sticker )?)+$/);
    expect(sequence.match(/sticker/g)).toHaveLength(1);
  });

  it('starts the wall with an about note giving the site description and the lyrics credit', () => {
    const root = document.createElement('div');
    const raw = minimalRawContent();
    raw.site.description = 'Songs I like.';

    renderMarginalia(root, normalizeContent(raw, CONTENT_URL))();

    const about = root.querySelector('.wall')!.firstElementChild!;
    expect(about.id).toBe(ABOUT_ID);
    expect(about.textContent).toContain('Songs I like.');
    expect(about.textContent).toContain(LYRICS_CREDIT);
  });

  it('names the about note for assistive technology by its heading', () => {
    const root = document.createElement('div');

    renderMarginalia(root, contentWithLyrics('one'))();

    const about = root.querySelector<HTMLElement>(`#${ABOUT_ID}`)!;
    const heading = root.querySelector(`#${about.getAttribute('aria-labelledby')!}`);
    expect(heading?.tagName).toBe('H2');
  });

  it('ends the page with a "Make your own" link to the repository', () => {
    const root = document.createElement('div');
    const raw = minimalRawContent();
    raw.site.repository = 'https://example.test/my-fork';

    renderMarginalia(root, normalizeContent(raw, CONTENT_URL))();

    const link = root.querySelector<HTMLAnchorElement>('footer a')!;
    expect(link.textContent).toBe('Make your own');
    expect(link.href).toBe('https://example.test/my-fork');
    expect(root.lastElementChild?.tagName).toBe('FOOTER');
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
