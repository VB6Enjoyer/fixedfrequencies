import { describe, expect, it } from 'vitest';
import type { Lyric } from '../../data/types';
import { INK_COLORS, PAPER_COLORS, TAPE_STRIP_COUNTS, TAPE_TYPES } from './materials';
import { renderScrap } from './scrap';
import type { ScrapStyle } from './scrap-style';

const lyric: Lyric = {
  id: 'la-tarde-1kdhylm',
  text: 'Quedate un rato más,\nque la tarde todavía',
  lang: 'es',
  tags: [],
  song: { title: 'La tarde', artist: 'Artista de Ejemplo', links: {} },
};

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
    expect(renderScrap(lyric, style).id).toBe('la-tarde-1kdhylm');
  });

  it('keeps the lyric as real text, one element per line', () => {
    const lines = renderScrap(lyric, style).querySelectorAll('.scrap__text .scrap__line');
    expect([...lines].map((line) => line.textContent)).toEqual([
      'Quedate un rato más,',
      'que la tarde todavía',
    ]);
  });

  it('keeps blank lines as stanza breaks', () => {
    const scrap = renderScrap({ ...lyric, text: 'verse one\n\nverse two' }, style);
    expect([...scrap.querySelectorAll('.scrap__line')].map((line) => line.textContent)).toEqual([
      'verse one',
      '',
      'verse two',
    ]);
  });

  it('marks the lyric with its language', () => {
    expect(renderScrap(lyric, style).querySelector<HTMLElement>('.scrap__text')?.lang).toBe('es');
  });

  it('leaves the language unset for lyrics without one, so they inherit the page language', () => {
    const { lang: _lang, ...english } = lyric;
    expect(renderScrap(english, style).querySelector('.scrap__text')?.hasAttribute('lang')).toBe(
      false,
    );
  });

  it('names the song for screen readers', () => {
    expect(renderScrap(lyric, style).querySelector('figcaption')?.textContent).toBe(
      'La tarde, by Artista de Ejemplo',
    );
  });

  it('exposes paper, ink and tape for the stylesheet', () => {
    const scrap = renderScrap(lyric, style);
    expect(scrap.dataset).toMatchObject({ paper: 'aged', ink: 'fountain-pen', tape: 'corners' });
  });

  it('passes colours, tilt, width and texture filter as CSS variables', () => {
    const scrap = renderScrap(lyric, style);
    expect(scrap.style.getPropertyValue('--paper-color')).toBe(PAPER_COLORS.aged);
    expect(scrap.style.getPropertyValue('--ink-color')).toBe(INK_COLORS['fountain-pen']);
    expect(scrap.style.getPropertyValue('--tilt')).toBe('-3.14deg');
    expect(scrap.style.getPropertyValue('--min-width')).toBe('12.50rem');
    expect(scrap.style.getPropertyValue('--paper-filter')).toBe('url(#mg-paper-torn-2)');
  });

  it('uses the cut-paper texture for cards and sticky notes', () => {
    const scrap = renderScrap(lyric, { ...style, paper: 'sticky-note' });
    expect(scrap.style.getPropertyValue('--paper-filter')).toBe('url(#mg-paper-cut-2)');
  });

  it.each(TAPE_TYPES)('adds the right number of strips for %s tape', (tape) => {
    const scrap = renderScrap(lyric, { ...style, tape });
    expect(scrap.querySelectorAll('.scrap__tape')).toHaveLength(TAPE_STRIP_COUNTS[tape]);
  });

  it('hides decorative layers from assistive technology', () => {
    const scrap = renderScrap(lyric, style);
    for (const decoration of scrap.querySelectorAll('.scrap__paper, .scrap__tape')) {
      expect(decoration.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('shows lyric text literally instead of interpreting it as HTML', () => {
    const scrap = renderScrap({ ...lyric, text: '<img src=x onerror=alert(1)>' }, style);
    expect(scrap.querySelector('img')).toBeNull();
    expect(scrap.querySelector('.scrap__text')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });
});
