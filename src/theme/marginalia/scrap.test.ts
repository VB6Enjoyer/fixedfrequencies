import { describe, expect, it } from 'vitest';
import type { Lyric } from '../../data/types';
import { INK_COLORS, PAPER_COLORS, TAPE_STRIP_COUNTS, TAPE_TYPES } from './materials';
import { detailsId, renderScrap } from './scrap';
import type { ScrapStyle } from './scrap-style';

const lyric: Lyric = {
  id: 'la-tarde-1kdhylm',
  text: 'Quedate un rato más,\nque la tarde todavía',
  lang: 'es',
  tags: [],
  song: { title: 'La tarde', artist: 'Artista de Ejemplo', links: {} },
};

const OPTIONS = { translationLanguage: 'en' };

const style: ScrapStyle = {
  paper: 'aged',
  ink: 'fountain-pen',
  tape: 'corners',
  tilt: -3.14159,
  tapeTilt: 4,
  textureVariant: 2,
  minWidthRem: 12.5,
};

describe('renderScrap', () => {
  it('uses the lyric ID as the element ID so deep links can target it', () => {
    expect(renderScrap(lyric, style, OPTIONS).id).toBe('la-tarde-1kdhylm');
  });

  it('keeps the lyric as real text, one element per line', () => {
    const lines = renderScrap(lyric, style, OPTIONS).querySelectorAll('.scrap__text .scrap__line');
    expect([...lines].map((line) => line.textContent)).toEqual([
      'Quedate un rato más,',
      'que la tarde todavía',
    ]);
  });

  it('keeps blank lines as stanza breaks', () => {
    const scrap = renderScrap({ ...lyric, text: 'verse one\n\nverse two' }, style, OPTIONS);
    expect([...scrap.querySelectorAll('.scrap__line')].map((line) => line.textContent)).toEqual([
      'verse one',
      '',
      'verse two',
    ]);
  });

  it('marks the lyric with its language', () => {
    expect(
      renderScrap(lyric, style, OPTIONS).querySelector<HTMLElement>('.scrap__text')?.lang,
    ).toBe('es');
  });

  it('leaves the language unset for lyrics without one, so they inherit the page language', () => {
    const { lang: _lang, ...english } = lyric;
    expect(
      renderScrap(english, style, OPTIONS).querySelector('.scrap__text')?.hasAttribute('lang'),
    ).toBe(false);
  });

  it('names the song for screen readers', () => {
    expect(renderScrap(lyric, style, OPTIONS).querySelector('figcaption')?.textContent).toBe(
      'La tarde, by Artista de Ejemplo',
    );
  });

  it('exposes paper, ink and tape for the stylesheet', () => {
    const scrap = renderScrap(lyric, style, OPTIONS);
    expect(scrap.dataset).toMatchObject({ paper: 'aged', ink: 'fountain-pen', tape: 'corners' });
  });

  it('passes colours, tilt, width and texture filter as CSS variables', () => {
    const scrap = renderScrap(lyric, style, OPTIONS);
    expect(scrap.style.getPropertyValue('--paper-color')).toBe(PAPER_COLORS.aged);
    expect(scrap.style.getPropertyValue('--ink-color')).toBe(INK_COLORS['fountain-pen']);
    expect(scrap.style.getPropertyValue('--tilt')).toBe('-3.14deg');
    expect(scrap.style.getPropertyValue('--min-width')).toBe('12.50rem');
    expect(scrap.style.getPropertyValue('--paper-filter')).toBe('url(#mg-paper-torn-2)');
  });

  it('takes its baked paper texture from the edge and variant it was given', () => {
    const scrap = renderScrap(lyric, { ...style, paper: 'sticky-note' }, OPTIONS);
    expect(scrap.style.getPropertyValue('--paper-texture')).toBe('var(--paper-texture-cut-2)');
  });

  it('uses the cut-paper texture for cards and sticky notes', () => {
    const scrap = renderScrap(lyric, { ...style, paper: 'sticky-note' }, OPTIONS);
    expect(scrap.style.getPropertyValue('--paper-filter')).toBe('url(#mg-paper-cut-2)');
  });

  it('holds the scrap with a paper clip, hidden from screen readers, when it has no tape', () => {
    const scrap = renderScrap(lyric, { ...style, tape: 'clip' }, OPTIONS);
    const clips = scrap.querySelectorAll('.scrap__clip');
    expect(clips).toHaveLength(1);
    expect(clips[0]!.getAttribute('aria-hidden')).toBe('true');
  });

  it.each(TAPE_TYPES.filter((tape) => tape !== 'clip'))(
    'adds no paper clip with %s tape',
    (tape) => {
      const scrap = renderScrap(lyric, { ...style, tape }, OPTIONS);
      expect(scrap.querySelector('.scrap__clip')).toBeNull();
    },
  );

  it.each(TAPE_TYPES)('adds the right number of strips for %s tape', (tape) => {
    const scrap = renderScrap(lyric, { ...style, tape }, OPTIONS);
    expect(scrap.querySelectorAll('.scrap__tape')).toHaveLength(TAPE_STRIP_COUNTS[tape]);
  });

  it('hides decorative layers from assistive technology', () => {
    const scrap = renderScrap(lyric, style, OPTIONS);
    for (const decoration of scrap.querySelectorAll('.scrap__paper, .scrap__tape')) {
      expect(decoration.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('shows lyric text literally instead of interpreting it as HTML', () => {
    const scrap = renderScrap({ ...lyric, text: '<img src=x onerror=alert(1)>' }, style, OPTIONS);
    expect(scrap.querySelector('img')).toBeNull();
    expect(scrap.querySelector('.scrap__text')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('renderScrap back face', () => {
  const fullLyric: Lyric = {
    ...lyric,
    translation: 'Stay a little longer,\nthe afternoon still',
    song: {
      title: 'La tarde',
      artist: 'Artista de Ejemplo',
      album: 'Discos',
      year: 1998,
      links: {
        spotify: 'https://open.spotify.com/track/abc',
        youtube: 'https://www.youtube.com/watch?v=xyz',
      },
    },
  };

  function back(scrap: HTMLElement): HTMLElement {
    return scrap.querySelector<HTMLElement>('.scrap__face--back')!;
  }

  it('shows the song title, artist, album and year', () => {
    const details = back(renderScrap(fullLyric, style, OPTIONS));
    expect(details.querySelector('.scrap__song-title')?.textContent).toBe('La tarde');
    expect(details.querySelector('.scrap__artist')?.textContent).toBe('Artista de Ejemplo');
    expect(details.querySelector('.scrap__release')?.textContent).toBe('Discos (1998)');
  });

  it.each([
    [{ album: 'Discos' }, 'Discos'],
    [{ year: 1998 }, '1998'],
  ])('describes a partial release %j as %s', (release, expected) => {
    const song = { ...lyric.song, ...release };
    const details = back(renderScrap({ ...lyric, song }, style, OPTIONS));
    expect(details.querySelector('.scrap__release')?.textContent).toBe(expected);
  });

  it('leaves out the release line when there is neither album nor year', () => {
    expect(back(renderScrap(lyric, style, OPTIONS)).querySelector('.scrap__release')).toBeNull();
  });

  it('shows the translation line by line, marked with the translation language', () => {
    const text = back(
      renderScrap(fullLyric, style, { translationLanguage: 'en-GB' }),
    ).querySelector<HTMLElement>('.scrap__translation-text')!;
    expect(text.lang).toBe('en-GB');
    expect([...text.querySelectorAll('.scrap__line')].map((line) => line.textContent)).toEqual([
      'Stay a little longer,',
      'the afternoon still',
    ]);
  });

  it('leaves out the translation for lyrics without one', () => {
    expect(
      back(renderScrap(lyric, style, OPTIONS)).querySelector('.scrap__translation'),
    ).toBeNull();
  });

  it('links to Spotify and YouTube in a new tab without leaking the page to them', () => {
    const links = [...back(renderScrap(fullLyric, style, OPTIONS)).querySelectorAll('a')];
    expect(links.map((link) => [link.textContent, link.href, link.target, link.rel])).toEqual([
      [
        '♪Spotify (opens in a new tab)',
        'https://open.spotify.com/track/abc',
        '_blank',
        'noopener noreferrer',
      ],
      [
        '▶YouTube (opens in a new tab)',
        'https://www.youtube.com/watch?v=xyz',
        '_blank',
        'noopener noreferrer',
      ],
    ]);
  });

  it('leaves out the links list for songs without links', () => {
    expect(back(renderScrap(lyric, style, OPTIONS)).querySelector('.scrap__links')).toBeNull();
  });

  it('starts inert so its links can’t be reached until the scrap is flipped', () => {
    expect(back(renderScrap(fullLyric, style, OPTIONS)).inert).toBe(true);
  });

  it('shows song details literally instead of interpreting them as HTML', () => {
    const song = { ...lyric.song, title: '<b>bold</b>', artist: '<script>x</script>' };
    const scrap = renderScrap({ ...lyric, song }, style, OPTIONS);
    expect(scrap.querySelector('b, script')).toBeNull();
    expect(back(scrap).querySelector('.scrap__song-title')?.textContent).toBe('<b>bold</b>');
  });
});

describe('renderScrap flip button', () => {
  it('is a real button that controls the back face and starts collapsed', () => {
    const button = renderScrap(lyric, style, OPTIONS).querySelector('button.scrap__flip')!;
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe(detailsId(lyric.id));
  });

  it('is named after the song', () => {
    const button = renderScrap(lyric, style, OPTIONS).querySelector('button.scrap__flip')!;
    expect(button.textContent).toBe('About “La tarde”');
  });

  it('comes before the back face, so Tab moves from it into the song’s links', () => {
    const scrap = renderScrap(lyric, style, OPTIONS);
    const button = scrap.querySelector('.scrap__flip')!;
    const backFace = scrap.querySelector('.scrap__face--back')!;
    expect(
      button.compareDocumentPosition(backFace) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe('renderScrap peek', () => {
  it('pencils the song and artist in the margin, hidden from screen readers', () => {
    const peek = renderScrap(lyric, style, OPTIONS).querySelector('.scrap__peek')!;
    expect(peek.textContent).toBe('La tarde · Artista de Ejemplo');
    expect(peek.getAttribute('aria-hidden')).toBe('true');
  });
});
