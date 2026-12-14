import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Lyric, Site } from '../../data/types';
import { ABOUT_ID, renderAboutScrap } from './about';
import {
  enableInteractions,
  FLIPPED_CLASS,
  parseLyricHash,
  setFlipped,
  TURNED_CLASS,
} from './interactions';
import { renderScrap } from './scrap';
import { pickScrapStyle } from './scrap-style';

function makeLyric(id: string): Lyric {
  return {
    id,
    text: `words of ${id}`,
    tags: [],
    song: { title: id, artist: 'Artist', links: { spotify: 'https://open.spotify.com/x' } },
  };
}

const SITE: Site = {
  title: 'Test Site',
  translationLanguage: 'en',
  description: 'A test wall.',
  repositoryUrl: 'https://example.test/repo',
  shuffle: false,
  dropIn: false,
  tagFilter: false,
};

let wall: HTMLElement;
let stop: (() => void) | undefined;

function scrap(id: string): HTMLElement {
  return wall.querySelector<HTMLElement>(`[id="${id}"]`)!;
}

function flippedIds(): string[] {
  return [...wall.querySelectorAll(`.${FLIPPED_CLASS}`)].map((element) => element.id);
}

async function setUpWall(ids: string[], hash = ''): Promise<void> {
  history.replaceState(null, '', `/${hash}`);
  wall = document.createElement('main');
  // Like the real wall, it starts with the about note.
  wall.append(
    renderAboutScrap(SITE).element,
    ...ids.map((id) =>
      renderScrap(makeLyric(id), pickScrapStyle({ id }), { translationLanguage: 'en' }),
    ),
  );
  const desk = document.createElement('div');
  desk.className = 'desk';
  document.body.append(desk, wall);
  stop = enableInteractions(wall, Promise.resolve());
  await Promise.resolve(); // let the "wall is ready" step run
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  stop?.();
  stop = undefined;
  document.body.replaceChildren();
  window.getSelection()?.removeAllRanges();
});

describe('parseLyricHash', () => {
  it.each([
    ['#la-tarde-1kdhylm', 'la-tarde-1kdhylm'],
    ['la-tarde-1kdhylm', 'la-tarde-1kdhylm'],
    ['#lyric-0l903zt', 'lyric-0l903zt'],
  ])('reads %s as a lyric ID', (hash, expected) => {
    expect(parseLyricHash(hash)).toBe(expected);
  });

  it.each(['', '#', '#Not An ID', '#<script>', '#%E0%A4%A', '#a"]'])(
    'ignores %j, which cannot be a lyric ID',
    (hash) => {
      expect(parseLyricHash(hash)).toBeUndefined();
    },
  );
});

describe('setFlipped', () => {
  it('keeps the class, the button state and the back’s inert flag in step', async () => {
    await setUpWall(['a-1']);
    const element = scrap('a-1');
    const button = element.querySelector('.scrap__flip')!;
    const back = element.querySelector<HTMLElement>('.scrap__face--back')!;

    setFlipped(element, true);
    expect([
      element.classList.contains(FLIPPED_CLASS),
      button.getAttribute('aria-expanded'),
      back.inert,
    ]).toEqual([true, 'true', false]);

    setFlipped(element, false);
    expect([
      element.classList.contains(FLIPPED_CLASS),
      button.getAttribute('aria-expanded'),
      back.inert,
    ]).toEqual([false, 'false', true]);
  });
});

describe('setFlipped: turned marker', () => {
  it('marks a scrap as turned once it really turns, so its tape only re-sticks then', async () => {
    await setUpWall(['a-1']);
    const element = scrap('a-1');

    setFlipped(element, false);
    expect(element.classList.contains(TURNED_CLASS)).toBe(false);

    setFlipped(element, true);
    expect(element.classList.contains(TURNED_CLASS)).toBe(true);
  });
});

describe('enableInteractions', () => {
  it('flips a scrap when it is clicked, and back when clicked again', async () => {
    await setUpWall(['a-1']);

    scrap('a-1').querySelector<HTMLElement>('.scrap__text')!.click();
    expect(flippedIds()).toEqual(['a-1']);

    scrap('a-1').querySelector<HTMLElement>('.scrap__details')!.click();
    expect(flippedIds()).toEqual([]);
  });

  it('flips a scrap from its button, which is what Enter and Space press', async () => {
    await setUpWall(['a-1']);

    scrap('a-1').querySelector<HTMLButtonElement>('.scrap__flip')!.click();

    expect(flippedIds()).toEqual(['a-1']);
  });

  it('keeps only one scrap flipped at a time', async () => {
    await setUpWall(['a-1', 'b-2']);

    scrap('a-1').click();
    scrap('b-2').click();

    expect(flippedIds()).toEqual(['b-2']);
  });

  it('follows a listening link without flipping the scrap back', async () => {
    await setUpWall(['a-1']);
    scrap('a-1').click();
    const link = scrap('a-1').querySelector('a')!;
    link.addEventListener('click', (event) => event.preventDefault());

    link.click();

    expect(flippedIds()).toEqual(['a-1']);
  });

  it('turns the scrap back when the desk is clicked', async () => {
    await setUpWall(['a-1']);
    scrap('a-1').click();

    document.querySelector<HTMLElement>('.desk')!.click();

    expect(flippedIds()).toEqual([]);
  });

  it('turns the scrap back on Escape and returns focus to its button', async () => {
    await setUpWall(['a-1']);
    scrap('a-1').click();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(flippedIds()).toEqual([]);
    expect(document.activeElement).toBe(scrap('a-1').querySelector('.scrap__flip'));
  });

  it('does not flip when the click ends a text selection inside the scrap', async () => {
    await setUpWall(['a-1']);
    const text = scrap('a-1').querySelector('.scrap__line')!;
    const range = document.createRange();
    range.selectNodeContents(text);
    window.getSelection()!.addRange(range);

    scrap('a-1').click();

    expect(flippedIds()).toEqual([]);
  });

  it('puts the flipped scrap in the address so it can be shared, without adding history', async () => {
    await setUpWall(['a-1']);
    const historyLength = history.length;

    scrap('a-1').click();
    expect(window.location.hash).toBe('#a-1');

    scrap('a-1').click();
    expect(window.location.hash).toBe('');
    expect(history.length).toBe(historyLength);
  });

  it('leaves an unrelated address fragment alone when nothing is flipped', async () => {
    await setUpWall(['a-1'], '#somewhere');

    document.querySelector<HTMLElement>('.desk')!.click();

    expect(window.location.hash).toBe('#somewhere');
  });

  it('opens the scrap named in the address once the wall is ready, and scrolls to it', async () => {
    await setUpWall(['a-1', 'b-2'], '#b-2');

    expect(flippedIds()).toEqual(['b-2']);
    expect(scrap('b-2').scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(scrap('b-2').querySelector('.scrap__flip'));
  });

  it('ignores an address naming a lyric that is not on the wall', async () => {
    await setUpWall(['a-1'], '#missing-123');

    expect(flippedIds()).toEqual([]);
  });

  it('opens a scrap when the address fragment changes, e.g. from a link', async () => {
    await setUpWall(['a-1', 'b-2']);

    history.replaceState(null, '', '/#a-1');
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    expect(flippedIds()).toEqual(['a-1']);
  });

  it('does not flip the about note, which has no back', async () => {
    await setUpWall(['a-1']);

    scrap(ABOUT_ID).click();

    expect(flippedIds()).toEqual([]);
  });

  it('turns a flipped scrap back when the about note is clicked', async () => {
    await setUpWall(['a-1']);
    scrap('a-1').click();

    scrap(ABOUT_ID).click();

    expect(flippedIds()).toEqual([]);
  });

  it('ignores an address naming the about note', async () => {
    await setUpWall(['a-1'], `#${ABOUT_ID}`);

    expect(flippedIds()).toEqual([]);
    expect(scrap(ABOUT_ID).scrollIntoView).not.toHaveBeenCalled();
  });

  it('stops responding once disabled', async () => {
    await setUpWall(['a-1']);

    stop?.();
    scrap('a-1').click();

    expect(flippedIds()).toEqual([]);
  });
});
