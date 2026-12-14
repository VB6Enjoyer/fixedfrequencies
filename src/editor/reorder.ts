import { DRAG_HANDLE_CLASS } from './fields';

/** Class on the item being dragged. */
export const DRAGGING_CLASS = 'is-dragging';

/** Marks a list made reorderable, so a list inside another only moves its own items. */
const REORDERABLE_ATTRIBUTE = 'data-reorderable';

/** How far, in pixels, the pointer must move before a press on a handle becomes a drag. */
const DRAG_THRESHOLD_PX = 4;
/** How close to the window's top or bottom edge, in pixels, the page starts scrolling. */
const AUTO_SCROLL_EDGE_PX = 60;
/** Fastest the page scrolls while dragging, in pixels per frame, right at the edge. */
const AUTO_SCROLL_MAX_SPEED_PX = 18;

/** Where an item sits on the page, top and bottom. */
export interface Slot {
  top: number;
  bottom: number;
}

interface Drag {
  pointerId: number;
  handle: HTMLElement;
  items: HTMLElement[];
  slots: Slot[];
  from: number;
  to: number;
  /** Where on the page the pointer was pressed. */
  startPageY: number;
  lastClientY: number;
  /** How far the others move to make room: the dragged item's height and its gap. */
  step: number;
  started: boolean;
  scrollFrame: number;
}

/**
 * Lets the items of `list` (its direct children) be dragged into a new order by their
 * handles, with a mouse, a pen or a finger. While dragging, the item follows the pointer,
 * the others slide aside to show where it will land, and the page scrolls when the
 * pointer nears the top or bottom of the window. Escape puts it back. Listeners are on
 * the list itself, so they go when the form is redrawn.
 *
 * @param onMove called once the item is dropped somewhere new, with its old and new index.
 */
export function makeReorderable(
  list: HTMLElement,
  onMove: (from: number, to: number) => void,
): void {
  list.setAttribute(REORDERABLE_ATTRIBUTE, '');
  let drag: Drag | undefined;

  const reset = (): void => {
    if (!drag) return;
    cancelAnimationFrame(drag.scrollFrame);
    for (const item of drag.items) {
      item.style.translate = '';
      item.classList.remove(DRAGGING_CLASS);
    }
    if (drag.handle.hasPointerCapture(drag.pointerId)) {
      drag.handle.releasePointerCapture(drag.pointerId);
    }
    drag = undefined;
  };

  /** Moves the dragged item with the pointer, never past either end of the list. */
  const follow = (current: Drag): number => {
    const offset = clampOffset(
      current.slots,
      current.from,
      current.lastClientY + window.scrollY - current.startPageY,
    );
    current.to = landingIndex(current.slots, current.from, offset);
    current.items.forEach((item, index) => {
      const shift =
        index === current.from ? offset : shiftFor(index, current.from, current.to) * current.step;
      item.style.translate = `0 ${shift}px`;
    });
    return offset;
  };

  const autoScroll = (): void => {
    if (!drag?.started) return;
    const current = drag;
    const speed = autoScrollSpeed(current.lastClientY, window.innerHeight);
    const offset = follow(current);
    const [lowest, highest] = offsetRange(current.slots, current.from);
    // Once the item is at the end of the list there's nowhere further to scroll it to.
    const atEnd = (speed < 0 && offset <= lowest) || (speed > 0 && offset >= highest);
    if (speed !== 0 && !atEnd) {
      window.scrollBy(0, speed);
      follow(current);
    }
    current.scrollFrame = requestAnimationFrame(autoScroll);
  };

  const handlePointerDown = (event: PointerEvent): void => {
    if (!event.isPrimary || event.button !== 0) return;
    const handle = event.target instanceof Element ? event.target.closest('button') : null;
    if (!(handle instanceof HTMLElement) || !handle.classList.contains(DRAG_HANDLE_CLASS)) return;
    if (handle.closest(`[${REORDERABLE_ATTRIBUTE}]`) !== list) return;
    const items = [...list.children].filter(
      (child): child is HTMLElement => child instanceof HTMLElement,
    );
    const from = items.findIndex((item) => item.contains(handle));
    if (from === -1) return;

    const slots = items.map((item) => {
      const rect = item.getBoundingClientRect();
      return { top: rect.top + window.scrollY, bottom: rect.bottom + window.scrollY };
    });
    const dragged = slots[from]!;
    handle.setPointerCapture(event.pointerId);
    drag = {
      pointerId: event.pointerId,
      handle,
      items,
      slots,
      from,
      to: from,
      startPageY: event.clientY + window.scrollY,
      lastClientY: event.clientY,
      step:
        dragged.bottom -
        dragged.top +
        Number.parseFloat(getComputedStyle(items[from]!).marginBottom || '0'),
      started: false,
      scrollFrame: 0,
    };
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.lastClientY = event.clientY;
    if (!drag.started) {
      if (Math.abs(event.clientY + window.scrollY - drag.startPageY) < DRAG_THRESHOLD_PX) return;
      drag.started = true;
      drag.items[drag.from]!.classList.add(DRAGGING_CLASS);
      drag.scrollFrame = requestAnimationFrame(autoScroll);
    }
    event.preventDefault();
    follow(drag);
  };

  const handlePointerUp = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { from, to, started } = drag;
    reset();
    if (started && to !== from) onMove(from, to);
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && drag?.started) reset();
  };

  list.addEventListener('pointerdown', handlePointerDown);
  list.addEventListener('pointermove', handlePointerMove);
  list.addEventListener('pointerup', handlePointerUp);
  list.addEventListener('pointercancel', reset);
  // The pressed handle has focus, so Escape reaches the list.
  list.addEventListener('keydown', handleKeydown);
}

/**
 * Where the item dragged from `from` lands once moved `offset` pixels: past every item
 * whose middle its leading edge has crossed (its bottom going down, its top going up).
 * Tall items need only half a neighbour's height to swap with it.
 */
export function landingIndex(slots: readonly Slot[], from: number, offset: number): number {
  const dragged = slots[from]!;
  let to = from;
  for (let index = from + 1; index < slots.length; index += 1) {
    if (dragged.bottom + offset <= middleOf(slots[index]!)) break;
    to = index;
  }
  for (let index = from - 1; index >= 0; index -= 1) {
    if (dragged.top + offset >= middleOf(slots[index]!)) break;
    to = index;
  }
  return to;
}

/**
 * How fast the page scrolls while dragging with the pointer at `clientY`: nothing away
 * from the edges, faster the closer it gets to one. Negative scrolls up.
 */
export function autoScrollSpeed(clientY: number, windowHeight: number): number {
  const fromTop = AUTO_SCROLL_EDGE_PX - clientY;
  if (fromTop > 0)
    return -Math.ceil(
      (Math.min(fromTop, AUTO_SCROLL_EDGE_PX) / AUTO_SCROLL_EDGE_PX) * AUTO_SCROLL_MAX_SPEED_PX,
    );
  const fromBottom = clientY - (windowHeight - AUTO_SCROLL_EDGE_PX);
  if (fromBottom > 0)
    return Math.ceil(
      (Math.min(fromBottom, AUTO_SCROLL_EDGE_PX) / AUTO_SCROLL_EDGE_PX) * AUTO_SCROLL_MAX_SPEED_PX,
    );
  return 0;
}

/** How far the item at `from` can move: up to the list's top, down to its bottom. */
function offsetRange(slots: readonly Slot[], from: number): [number, number] {
  const dragged = slots[from]!;
  return [slots[0]!.top - dragged.top, slots.at(-1)!.bottom - dragged.bottom];
}

function clampOffset(slots: readonly Slot[], from: number, offset: number): number {
  const [lowest, highest] = offsetRange(slots, from);
  return Math.min(Math.max(offset, lowest), highest);
}

function middleOf({ top, bottom }: Slot): number {
  return (top + bottom) / 2;
}

/** -1 to move up a place, 1 to move down one, 0 to stay, for an item the dragged one passes. */
function shiftFor(index: number, from: number, to: number): number {
  if (from < to && index > from && index <= to) return -1;
  if (to < from && index >= to && index < from) return 1;
  return 0;
}
