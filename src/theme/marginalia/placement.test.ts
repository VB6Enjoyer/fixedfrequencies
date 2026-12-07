import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLACED_CLASS, PLACEMENT_STAGGER_MS, placeOnScroll, UNPLACED_CLASS } from './placement';

/** Stands in for IntersectionObserver: tests decide what comes into view, and where. */
class FakeObserver {
  static latest: FakeObserver | undefined;
  readonly observed = new Set<Element>();

  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeObserver.latest = this;
  }

  observe(element: Element): void {
    this.observed.add(element);
  }

  unobserve(element: Element): void {
    this.observed.delete(element);
  }

  disconnect(): void {
    this.observed.clear();
  }

  /** Brings these elements into view, each at the given distance from the top. */
  show(...items: { element: Element; top: number }[]): void {
    const entries = items.map(({ element, top }) => ({
      target: element,
      isIntersecting: true,
      boundingClientRect: { top } as DOMRectReadOnly,
    }));
    this.callback(entries as IntersectionObserverEntry[], this as unknown as IntersectionObserver);
  }
}

function items(count: number): HTMLElement[] {
  return Array.from({ length: count }, () => document.createElement('div'));
}

function prefersReducedMotion(reduce: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce, media: query }));
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  prefersReducedMotion(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  FakeObserver.latest = undefined;
});

describe('placeOnScroll', () => {
  it('keeps everything out of sight until it comes into view', () => {
    const [first, second] = items(2);

    placeOnScroll([first!, second!], Promise.resolve());

    expect(first!.classList.contains(UNPLACED_CLASS)).toBe(true);
    expect(second!.classList.contains(UNPLACED_CLASS)).toBe(true);
  });

  it('only starts watching once the wall is laid out, so nothing lands in the wrong spot', async () => {
    let wallLaidOut: () => void = () => {};
    const ready = new Promise<void>((resolve) => (wallLaidOut = resolve));

    placeOnScroll(items(2), ready);
    expect(FakeObserver.latest!.observed.size).toBe(0);

    wallLaidOut();
    await ready;
    expect(FakeObserver.latest!.observed.size).toBe(2);
  });

  it('puts an item on the wall when it comes into view, and stops watching it', async () => {
    const [item] = items(1);
    placeOnScroll([item!], Promise.resolve());
    await Promise.resolve();

    FakeObserver.latest!.show({ element: item!, top: 100 });

    expect(item!.classList.contains(PLACED_CLASS)).toBe(true);
    expect(item!.classList.contains(UNPLACED_CLASS)).toBe(false);
    expect(FakeObserver.latest!.observed.has(item!)).toBe(false);
  });

  it('lands items that arrive together one after another, from the top down', async () => {
    const [lower, upper] = items(2);
    placeOnScroll([lower!, upper!], Promise.resolve());
    await Promise.resolve();

    FakeObserver.latest!.show({ element: lower!, top: 400 }, { element: upper!, top: 50 });

    expect(upper!.style.getPropertyValue('--place-delay')).toBe('0ms');
    expect(lower!.style.getPropertyValue('--place-delay')).toBe(`${PLACEMENT_STAGGER_MS}ms`);
  });

  it('shows everything at once when reduced motion is asked for', () => {
    prefersReducedMotion(true);
    const [item] = items(1);

    placeOnScroll([item!], Promise.resolve());

    expect(item!.className).toBe('');
    expect(FakeObserver.latest).toBeUndefined();
  });

  it('shows anything not yet placed once stopped', () => {
    const [item] = items(1);

    placeOnScroll([item!], Promise.resolve())();

    expect(item!.classList.contains(UNPLACED_CLASS)).toBe(false);
  });
});
