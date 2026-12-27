"use client";

import { type CSSProperties, type FocusEvent, type ReactNode, type UIEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { keyTurn, pageAt, swipeTurn, type Turn, type WheelMemory, wheelTurn } from "@/lib/page-turner";
import { PHONE_QUERY } from "@/lib/screen";
import styles from "./page-turner.module.css";

type PageTurnerProps = {
  /** The same text on a later visit opens where it was left. */
  id: string;
  /** What the pages belong to, for screen readers. */
  label: string;
  /** At most so many columns side by side, each at least 21 letters' height wide. */
  columns?: number;
  /** `prose` fills columns like a newspaper; `list` stays in one column while it fits. */
  kind?: "prose" | "list";
  /** Keep the buttons' room from the start: for texts that nearly always need them. */
  reserve?: boolean;
  children: ReactNode;
};

/** `place` is the part of the text (0 to 1) before the page in view: it survives a new size. */
type Pages = { count: number; columns: number; place: number };

// How far each text was read, for the whole visit.
const places = new Map<string, number>();

const pageOf = ({ count, place }: Pages) => Math.min(count - 1, Math.floor(place * count + 1e-6));

/**
 * A long text on one screen: columns that go on beyond the box, and the box moves along them a
 * page at a time. All of it is in the HTML; the style sheet alone sets page one, this only
 * counts and turns. By button, wheel, key, swipe, focus and the browser's own search: the box
 * really is scrolled, so the browser can bring a word into view by itself. Phones have no
 * pages: there the text simply goes on.
 */
export function PageTurner({ id, label, columns = 1, kind = "prose", reserve = false, children }: PageTurnerProps) {
  const root = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<Pages>(() => ({ count: 1, columns: kind === "list" ? 1 : columns, place: places.get(id) ?? 0 }));
  const page = pageOf(pages);

  /** Puts the page in view right into the box. A box that was hidden has lost its position. */
  const settle = useCallback(() => {
    const flow = text.current;
    const view = flow?.parentElement;
    if (view) {
      view.scrollLeft = page * stepOf(flow);
      view.scrollTop = 0;
    }
  }, [page]);
  useLayoutEffect(settle, [settle, pages]);

  useEffect(() => {
    const box = root.current;
    const flow = text.current;
    if (!box || !flow) {
      return;
    }
    let isGone = false;
    const measure = () => {
      const next = isGone ? null : countPages(box, flow, { columns, kind });
      if (next) {
        // Always a new object: the page has to be put right even when only the width changed.
        setPages((now) => ({ ...now, ...next }));
      }
    };
    const size = new ResizeObserver(measure);
    size.observe(box);
    // Parts of the text can arrive later.
    const words = new MutationObserver(measure);
    words.observe(flow, { childList: true, subtree: true });
    void document.fonts?.ready.then(measure);
    return () => {
      isGone = true;
      size.disconnect();
      words.disconnect();
    };
  }, [columns, kind]);

  /** Only a turn slides: where the browser went by itself, moving text would lead it astray. */
  function goTo(wanted: number, slides: boolean) {
    const target = Math.min(Math.max(wanted, 0), pages.count - 1);
    if (target === page) {
      return;
    }
    const held = document.activeElement;
    const place = target / pages.count;
    places.set(id, place);
    flushSync(() => setPages({ ...pages, place }));
    // A slide still running would do the same.
    text.current?.getAnimations?.().forEach((running) => running.cancel());
    if (slides) {
      slide(text.current, target - page);
    }
    // The button under the finger has just been switched off: the other one takes over.
    if (held instanceof HTMLButtonElement && held.disabled) {
      held.parentElement?.querySelector<HTMLButtonElement>("button:enabled")?.focus();
    }
  }

  // The document's listeners call the latest version of this.
  const turn = useRef((_by: Turn) => {});
  useEffect(() => {
    turn.current = (by) => goTo(page + by, true);
  });
  useEffect(() => {
    const element = root.current;
    return element ? listen(element, (by) => turn.current(by)) : undefined;
  }, []);

  /** A link on another page of the text got the focus. */
  const isFocusing = useRef(false);
  function followFocus(event: FocusEvent) {
    const flow = text.current;
    if (flow && pages.count > 1) {
      // The browser scrolls to it as well, in the same frame: this knows better where it is.
      isFocusing.current = true;
      requestAnimationFrame(() => {
        isFocusing.current = false;
      });
      goTo(pageAt(event.target.getBoundingClientRect().left - flow.getBoundingClientRect().left + 2, sizeOf(flow)), false);
    }
  }

  /** The browser scrolled to a word it found (Ctrl+F) or to a link: turn to that whole page. */
  function followScroll(event: UIEvent<HTMLDivElement>) {
    const view = event.currentTarget;
    const flow = text.current;
    if (event.target !== view || !flow || matchMedia(PHONE_QUERY).matches) {
      return;
    }
    if (Math.abs(view.scrollLeft - page * stepOf(flow)) > 2 || view.scrollTop !== 0) {
      const found = pageAt(view.scrollLeft + stepOf(flow) / 2, sizeOf(flow));
      if (found === page || isFocusing.current) {
        settle();
      } else {
        goTo(found, false);
      }
    }
  }

  const isTurning = pages.count > 1;
  return (
    <div ref={root} className={styles.turner} data-turning={isTurning || undefined} data-reserve={reserve || undefined}>
      <div data-view className={styles.view} onScroll={followScroll}>
        <div
          ref={text}
          className={styles.text}
          data-kind={kind}
          style={{ "--columns": pages.columns, "--count": pages.count } as CSSProperties}
          onFocus={followFocus}
        >
          {children}
        </div>
      </div>
      <div role="group" aria-label={`Pages: ${label}`} className={styles.buttons}>
        {isTurning && (
          <>
            <button type="button" disabled={page === 0} onClick={() => goTo(page - 1, true)}>
              Back
            </button>
            <button type="button" disabled={page === pages.count - 1} onClick={() => goTo(page + 1, true)}>
              Next
            </button>
            <span>
              {page + 1} of {pages.count}
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/** The width of a page and of the gap to the next one. */
const sizeOf = (flow: HTMLElement) => ({ width: flow.clientWidth, gap: parseFloat(getComputedStyle(flow).columnGap) || 0 });

const stepOf = (flow: HTMLElement) => {
  const { width, gap } = sizeOf(flow);
  return width + gap;
};

/** The page is there at once; it only looks as if it slid in. */
function slide(flow: HTMLElement | null, by: number) {
  if (flow && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    flow.animate?.([{ transform: `translateX(${by * stepOf(flow)}px)` }, { transform: "none" }], { duration: 240, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" });
  }
}

/**
 * How many pages the text has at the box's current size; null while the box isn't on screen.
 * On one page it has the buttons' room as well. A list takes as few columns as it can.
 */
function countPages(box: HTMLElement, flow: HTMLElement, { columns, kind }: Required<Pick<PageTurnerProps, "columns" | "kind">>) {
  if (matchMedia(PHONE_QUERY).matches) {
    return { count: 1, columns };
  }
  if (box.clientWidth === 0 || box.clientHeight === 0) {
    return null;
  }
  const { turning } = box.dataset;
  const before = flow.style.getPropertyValue("--columns");
  const count = (withButtons: boolean, sideBySide: number) => {
    box.toggleAttribute("data-turning", withButtons);
    flow.style.setProperty("--columns", String(sideBySide));
    return pageAt(lastLineOf(flow), sizeOf(flow)) + 1;
  };
  const ways = kind === "list" ? Array.from({ length: columns }, (_, index) => index + 1) : [columns];
  const whole = ways.find((way) => count(false, way) === 1);
  let result = { count: 1, columns: whole ?? columns };
  if (whole === undefined) {
    const counts = ways.map((way) => count(true, way));
    const fewest = Math.min(...counts);
    result = { count: fewest, columns: ways[counts.indexOf(fewest)] };
  }
  // React sets both again when it hears the result.
  flow.style.setProperty("--columns", before);
  if (turning === undefined) {
    box.removeAttribute("data-turning");
  } else {
    box.dataset.turning = turning;
  }
  return result;
}

/** From the text's left edge to its rightmost line. Not `scrollWidth`: Safari counts an empty column too many. */
function lastLineOf(flow: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(flow);
  const left = flow.getBoundingClientRect().left;
  return Math.max(0, ...Array.from(range.getClientRects(), (line) => (line.width > 0 ? line.left - left : 0)));
}

/* ---------- Wheel, keys and swipes: one set of listeners for all texts on the page ---------- */

const texts = new Map<HTMLElement, (by: Turn) => void>();
let stopListening: (() => void) | null = null;

function listen(element: HTMLElement, turn: (by: Turn) => void): () => void {
  texts.set(element, turn);
  stopListening ??= startListening();
  return () => {
    texts.delete(element);
    if (texts.size === 0) {
      stopListening?.();
      stopListening = null;
    }
  };
}

/** The text at the pointer or focus, else the first on screen that has more than one page. */
function textFor(target: EventTarget | null): ((by: Turn) => void) | undefined {
  const all = [...texts];
  const own = all.find(([element]) => target instanceof Node && element.contains(target));
  return (own ?? all.find(([element]) => element.clientWidth > 0 && element.dataset.turning !== undefined))?.[1];
}

const isBusy = () => document.querySelector("dialog[open]") !== null || matchMedia(PHONE_QUERY).matches;
const isIn = (target: EventTarget | null, selector: string) => target instanceof Element && target.closest(selector) !== null;
const FIELDS = "input, textarea, select, [contenteditable]";
// Wide code and tables move sideways by themselves (markdown.tsx).
const SCROLLS = "[data-scrolls]";

function startListening(): () => void {
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let memory: WheelMemory = { turned: 0, felt: 0 };
  let finger: { x: number; y: number; target: EventTarget | null } | null = null;

  document.addEventListener(
    "wheel",
    (event) => {
      const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (isBusy() || isIn(event.target, "textarea, select") || (isSideways && isIn(event.target, SCROLLS))) {
        return;
      }
      const result = wheelTurn(memory, event, Date.now());
      memory = result.memory;
      if (result.turn !== 0) {
        textFor(event.target)?.(result.turn);
      }
    },
    options,
  );
  document.addEventListener(
    "touchstart",
    ({ touches, target }) => {
      const isOne = touches.length === 1 && !isIn(target, `${FIELDS}, ${SCROLLS}`);
      finger = isOne ? { x: touches[0].clientX, y: touches[0].clientY, target } : null;
    },
    options,
  );
  document.addEventListener(
    "touchend",
    ({ changedTouches }) => {
      if (finger && !isBusy()) {
        const by = swipeTurn(changedTouches[0].clientX - finger.x, changedTouches[0].clientY - finger.y);
        if (by !== 0) {
          textFor(finger.target)?.(by);
        }
      }
      finger = null;
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      const by = keyTurn(event.key);
      const hasModifier = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (by === 0 || hasModifier || event.defaultPrevented || isBusy() || isIn(event.target, `${FIELDS}, ${SCROLLS}`)) {
        return;
      }
      const turn = textFor(event.target);
      if (turn) {
        event.preventDefault();
        turn(by);
      }
    },
    { signal: controller.signal },
  );
  return () => controller.abort();
}
