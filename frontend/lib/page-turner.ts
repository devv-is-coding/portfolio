/** The rules for turning the pages of a long text (components/site/page-turner.tsx). */

export type PageSize = { width: number; gap: number };

/**
 * The page (from 0) of a line that stands `offset` px from the text's left edge. A line may lie a
 * hair before its column: browsers measure in fractions of a pixel.
 */
export function pageAt(offset: number, { width, gap }: PageSize): number {
  return width > 0 ? Math.max(0, Math.floor((offset + 1) / (width + gap))) : 0;
}

export type Turn = -1 | 0 | 1;

// A finger or wheel has to mean it.
const SMALLEST_SWIPE = 45;
const SMALLEST_SCROLL = 8;
// A touchpad sends one movement as many small ones, for up to a second. After a pause it is a
// new movement; one that never pauses turns another page now and then.
const PAUSE = 160;
const NEXT_MOVEMENT = 250;
const SAME_MOVEMENT = 800;

/** When the wheel last turned a page, and when it last moved at all. */
export type WheelMemory = { turned: number; felt: number };

const larger = (a: number, b: number) => (Math.abs(a) > Math.abs(b) ? a : b);

/** One movement of the wheel, or of two fingers on a touchpad, is one page. */
export function wheelTurn(
  { turned, felt }: WheelMemory,
  wheel: { deltaX: number; deltaY: number; ctrlKey: boolean },
  now: number,
): { turn: Turn; memory: WheelMemory } {
  const distance = larger(wheel.deltaX, wheel.deltaY);
  const wait = now - felt > PAUSE ? NEXT_MOVEMENT : SAME_MOVEMENT;
  if (wheel.ctrlKey || Math.abs(distance) < SMALLEST_SCROLL || now - turned < wait) {
    return { turn: 0, memory: { turned, felt: now } };
  }
  return { turn: distance > 0 ? 1 : -1, memory: { turned: now, felt: now } };
}

/** A swipe to the left or up is the next page, as with paper. */
export function swipeTurn(dx: number, dy: number): Turn {
  const distance = larger(dx, dy);
  if (Math.abs(distance) < SMALLEST_SWIPE) {
    return 0;
  }
  return distance < 0 ? 1 : -1;
}

const KEYS: Readonly<Record<string, Turn>> = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };

export function keyTurn(key: string): Turn {
  return KEYS[key] ?? 0;
}
