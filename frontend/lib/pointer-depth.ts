import { PAGE_CHANGE_EVENT } from "@/lib/motion-level";

/*
 * What the mouse moves on devices of the level high: `data-tilt` boxes lean toward it and carry
 * a soft light (globals.css), and `data-depth` parts shift by that many pixels at most. Loaded
 * at the first movement of a mouse (lib/motion.ts), so phones never get it.
 * The style sheet's transitions make the steps smooth; when the mouse rests, nothing runs.
 */

const MOST_DEGREES = 3;

const clamp = (value: number) => Math.min(1, Math.max(-1, value));

/** How a box leans when the mouse is at `x`, `y`: parts of its width and height, from 0 to 1. */
export function tilt(x: number, y: number) {
  // Adding 0 turns -0 into 0.
  return { rotateX: clamp(1 - y * 2) * MOST_DEGREES + 0, rotateY: clamp(x * 2 - 1) * MOST_DEGREES + 0 };
}

/** Listens to the mouse until the signal ends it. */
export function startPointerDepth(signal: AbortSignal) {
  const { dataset } = document.documentElement;
  let box: HTMLElement | null = null;
  let place = new DOMRect();
  let latest: PointerEvent | null = null;

  function setFlat() {
    if (box) {
      box.style.transform = "";
      delete box.dataset.lightOn;
    }
    box = null;
  }

  function shift(x: number, y: number) {
    const px = (part: number, most: number) => `${Math.round(part * most * 10) / 10}px`;
    for (const part of document.querySelectorAll<HTMLElement>("[data-depth]")) {
      const most = Number(part.dataset.depth);
      part.style.translate = x === 0 && y === 0 ? "" : `${px(x, most)} ${px(y, most)}`;
    }
  }

  function move() {
    const event = latest;
    latest = null;
    if (!event) {
      return;
    }
    if (dataset.level !== "high") {
      setFlat();
      shift(0, 0);
      return;
    }
    const under = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tilt]") : null;
    if (under !== box) {
      setFlat();
      box = under;
      // Measured once, while the box is flat.
      place = under?.getBoundingClientRect() ?? place;
    }
    if (box && place.width > 0) {
      const x = event.clientX - place.left;
      const y = event.clientY - place.top;
      const { rotateX, rotateY } = tilt(x / place.width, y / place.height);
      box.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      box.style.setProperty("--light-x", `${x}px`);
      box.style.setProperty("--light-y", `${y}px`);
      box.dataset.lightOn = "";
    }
    shift(clamp((event.clientX / window.innerWidth) * 2 - 1), clamp((event.clientY / window.innerHeight) * 2 - 1));
  }

  function onMove(event: PointerEvent) {
    if (event.pointerType !== "mouse") {
      return;
    }
    const isWaiting = latest !== null;
    latest = event;
    if (!isWaiting) {
      requestAnimationFrame(move);
    }
  }

  window.addEventListener("pointermove", onMove, { passive: true, signal });
  window.addEventListener("pointerdown", setFlat, { signal });
  window.addEventListener(PAGE_CHANGE_EVENT, setFlat, { signal });
  document.documentElement.addEventListener("pointerleave", setFlat, { signal });
  signal.addEventListener("abort", () => {
    setFlat();
    shift(0, 0);
  });
}
