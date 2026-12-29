import { LEVEL_KEY, type MotionLevel, PAGE_CHANGE_EVENT } from "@/lib/motion-level";

const MIN_FRAMES = 60;
// A frame lost on a screen with 60 pictures a second. Not measured against the device's own
// speed: many phones switch between 60, 90 and 120 all the time.
const LONG_FRAME_MS = 25;
const MOST_LONG_FRAMES = 0.1;
// Under 50 pictures a second all the time.
const SLOW_FRAME_MS = 20;
const SMOOTH_RUNS_TO_CLIMB = 2;

// From the moment the new page is there: about as long as it takes to grow in.
const PAGE_CHANGE_MS = 450;
// Scrolling is over when no scroll event came for this long.
const SCROLL_END_MS = 100;
// Longer than any slow frame: the tab was hidden or the device asleep.
const PAUSE_MS = 1000;

/** Whether these frames (their lengths in ms) were smooth. Null: too few to say. */
export function judge(frames: readonly number[]): "smooth" | "slow" | null {
  if (frames.length < MIN_FRAMES) {
    return null;
  }
  const long = frames.filter((ms) => ms > LONG_FRAME_MS).length;
  const usual = [...frames].sort((a, b) => a - b)[Math.floor(frames.length / 2)] ?? 0;
  return long > frames.length * MOST_LONG_FRAMES || usual > SLOW_FRAME_MS ? "slow" : "smooth";
}

type Device = {
  isTouch: boolean;
  /** Its level was already corrected in the last days. */
  isKept: boolean;
  /** Smooth measurements in a row, this one included. */
  smoothRuns: number;
};

/** Down whenever it was slow; up only on a phone that proves twice that it can do more. */
export function nextLevel(level: MotionLevel, verdict: "smooth" | "slow", device: Device): MotionLevel {
  if (verdict === "slow") {
    return level === "high" ? "medium" : "low";
  }
  const canClimb = level === "medium" && device.isTouch && !device.isKept;
  return canClimb && device.smoothRuns >= SMOOTH_RUNS_TO_CLIMB ? "high" : level;
}

/**
 * Measures how smoothly the site moves on this device, while pages change and while the visitor
 * scrolls, and corrects the level guessed before the first paint. Never while a page loads: that
 * makes good phones stutter too. A new level counts from the next page change on, so nothing
 * changes under the visitor's eyes. Until the signal ends it.
 */
export function startMotionWatch(main: HTMLElement, signal: AbortSignal) {
  const { dataset } = document.documentElement;
  let level = dataset.level as MotionLevel;
  let isKept = dataset.levelFrom === "kept";
  let smoothRuns = 0;
  let frames: number[] = [];
  let frame = 0;
  let last = 0;
  let until = 0;

  function decide(verdict: "smooth" | "slow") {
    frames = [];
    smoothRuns = verdict === "smooth" ? smoothRuns + 1 : 0;
    const next = nextLevel(level, verdict, { isTouch: matchMedia("(pointer: coarse)").matches, isKept, smoothRuns });
    if (next !== level) {
      level = next;
      isKept = true;
      try {
        localStorage.setItem(LEVEL_KEY, `${level} ${Date.now()}`);
      } catch {
        // A blocked storage: it counts for this visit.
      }
    }
  }

  function count(now: number) {
    const ms = now - last;
    last = now;
    if (ms < PAUSE_MS) {
      frames.push(ms);
    }
    const verdict = judge(frames);
    if (verdict) {
      decide(verdict);
    }
    frame = now < until ? requestAnimationFrame(count) : 0;
  }

  /** Counts frames for the next `ms`. The first one only starts the clock. */
  function measure(ms: number) {
    until = performance.now() + ms;
    frame ||= requestAnimationFrame((now) => {
      last = now;
      frame = requestAnimationFrame(count);
    });
  }

  const pages = new MutationObserver(() => {
    // Before the visitor's first page change it is still the first page that loads.
    if (dataset.moved !== undefined) {
      measure(PAGE_CHANGE_MS);
    }
  });
  const onScroll = () => measure(SCROLL_END_MS);
  const onPageChange = () => {
    dataset.level = level;
  };
  pages.observe(main, { childList: true });
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  window.addEventListener(PAGE_CHANGE_EVENT, onPageChange, { signal });
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frame);
    pages.disconnect();
  });
}
