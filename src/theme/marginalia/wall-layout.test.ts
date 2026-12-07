import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyLayout,
  keepWallLaidOut,
  LAID_OUT_CLASS,
  measureDecoration,
  measureScrap,
  type WallDecoration,
  type WallScrap,
} from './wall-layout';

function makeScrap(id: string): HTMLElement {
  const scrap = document.createElement('figure');
  scrap.id = id;
  const text = document.createElement('blockquote');
  text.className = 'scrap__text';
  scrap.append(text);
  return scrap;
}

/** happy-dom doesn't do layout, so give an element the sizes a browser would report. */
function fakeLayout(element: HTMLElement, sizes: Record<string, number>): void {
  for (const [property, value] of Object.entries(sizes)) {
    Object.defineProperty(element, property, { configurable: true, value });
  }
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('measureScrap', () => {
  it('reports the scrap size, its tilt and the text box without padding', () => {
    const element = makeScrap('a');
    document.body.append(element); // computed styles need the element in the document
    const text = element.querySelector<HTMLElement>('.scrap__text')!;
    text.style.padding = '10px 20px 30px 40px';
    fakeLayout(element, { offsetWidth: 300, offsetHeight: 200 });
    fakeLayout(text, { offsetLeft: 0, offsetTop: 0, clientWidth: 300, clientHeight: 200 });

    expect(measureScrap({ element, tilt: 3 })).toEqual({
      id: 'a',
      width: 300,
      height: 200,
      text: { x: 40, y: 10, width: 240, height: 160 },
      tilt: 3,
    });
  });
});

describe('measureDecoration', () => {
  it('reports the decoration size along with its tilt, scrap and layer', () => {
    const element = document.createElement('div');
    fakeLayout(element, { offsetWidth: 120, offsetHeight: 140 });

    expect(
      measureDecoration({ element, id: 'cover-a', tilt: 4, anchorId: 'a', layer: 'above' }),
    ).toEqual({ id: 'cover-a', width: 120, height: 140, tilt: 4, anchorId: 'a', layer: 'above' });
  });
});

describe('applyLayout', () => {
  it('moves decorations to their placements too', () => {
    const wall = document.createElement('main');
    const decoration: WallDecoration = {
      element: document.createElement('div'),
      id: 'sticker-0',
      tilt: 0,
      anchorId: 'a',
      layer: 'above',
    };

    applyLayout(
      wall,
      [{ element: makeScrap('a'), tilt: 0 }],
      {
        placements: [
          { id: 'a', x: 0, y: 0 },
          { id: 'sticker-0', x: 15, y: 25 },
        ],
        height: 100,
      },
      [decoration],
    );

    expect([decoration.element.style.left, decoration.element.style.top]).toEqual(['15px', '25px']);
  });

  it('moves each scrap to its placement and sizes the wall to fit', () => {
    const wall = document.createElement('main');
    const scraps: WallScrap[] = [
      { element: makeScrap('a'), tilt: 0 },
      { element: makeScrap('b'), tilt: 0 },
    ];

    applyLayout(wall, scraps, {
      placements: [
        { id: 'a', x: 10, y: 20 },
        { id: 'b', x: 30.25, y: 40.75 },
      ],
      height: 512.2,
    });

    const positions = scraps.map(({ element }) => [
      parseFloat(element.style.left),
      parseFloat(element.style.top),
    ]);
    expect(positions).toEqual([
      [10, 20],
      [30.3, 40.8],
    ]);
    expect(wall.style.height).toBe('513px');
  });
});

describe('keepWallLaidOut', () => {
  it('positions the scraps straight away', () => {
    const wall = document.createElement('main');
    const element = makeScrap('a');
    wall.append(element);

    const { stop } = keepWallLaidOut(wall, [{ element, tilt: 0 }]);
    stop();

    expect(element.style.top).not.toBe('');
  });

  it('reveals the wall once fonts are ready, or after the wait limit', async () => {
    vi.useFakeTimers();
    const wall = document.createElement('main');
    const element = makeScrap('a');
    wall.append(element);

    const { ready, stop } = keepWallLaidOut(wall, [{ element, tilt: 0 }]);
    await vi.runAllTimersAsync();
    await ready;
    stop();

    expect(wall.classList.contains(LAID_OUT_CLASS)).toBe(true);
  });
});
