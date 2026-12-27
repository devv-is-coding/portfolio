"use client";

import { type MouseEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { keyTurn, swipeTurn, type Turn, type WheelMemory, wheelTurn } from "@/lib/page-turner";
import styles from "./picture-set.module.css";

export type LargePicture = {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  alt: string;
  /** The file as it was uploaded. */
  href: string;
};

type PictureSetProps = {
  /** What the pictures are of. */
  name: string;
  pictures: readonly LargePicture[];
  children: ReactNode;
};

/**
 * Links with `data-picture="3"` inside open that picture (from 0) in a window as large as the
 * screen, with a way to the ones before and after it. It is the browser's own dialog: Escape
 * closes it and the focus stays inside. A large picture loads only when it is opened.
 */
export function PictureSet({ name, pictures, children }: PictureSetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const picture = at === null ? undefined : pictures[at];
  const isOpen = picture !== undefined;
  const count = pictures.length;

  function open(event: MouseEvent) {
    const link = event.target instanceof Element ? event.target.closest<HTMLElement>("a[data-picture]") : null;
    const hasModifier = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
    const wanted = Number(link?.dataset.picture);
    if (!link || hasModifier || !pictures[wanted]) {
      return;
    }
    event.preventDefault();
    opener.current = link;
    setAt(wanted);
    // Closed a moment ago, and the browser hasn't said so yet: the window is still filled.
    if (isOpen && !dialog.current?.open) {
      dialog.current?.showModal();
    }
  }

  const goBy = useCallback((by: Turn) => setAt((now) => (now === null ? null : (now + by + count) % count)), [count]);

  function forget() {
    if (dialog.current?.open) {
      return;
    }
    setAt(null);
    opener.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!isOpen || !element) {
      return;
    }
    element.showModal();
    // Also when the visitor goes to another page: Next.js keeps this one, hidden.
    return () => element.close();
  }, [isOpen]);

  useEffect(() => (isOpen && count > 1 ? listen(goBy) : undefined), [isOpen, count, goBy]);

  return (
    <div className={styles.set} onClick={open}>
      {children}
      <dialog
        ref={dialog}
        aria-label={`Pictures: ${name}`}
        className={styles.viewer}
        onClose={forget}
        onClick={(event) => {
          event.stopPropagation();
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
      >
        {picture && (
          <>
            <picture key={picture.href} className="contents">
              <img
                src={picture.src}
                srcSet={picture.srcSet}
                sizes="100vw"
                alt={picture.alt}
                width={picture.width}
                height={picture.height}
                // Never larger than it is, plus its padding.
                style={{ maxWidth: `min(100%, ${picture.width + 24}px)` }}
              />
            </picture>
            <div className={styles.foot}>
              <p>
                <b>{name}</b>
                {count > 1 && (
                  <span role="status">
                    {(at ?? 0) + 1} of {count}
                  </span>
                )}
              </p>
              <div>
                {count > 1 && (
                  <>
                    <button type="button" onClick={() => goBy(-1)}>
                      Back
                    </button>
                    <button type="button" onClick={() => goBy(1)}>
                      Next
                    </button>
                  </>
                )}
                <a href={picture.href} target="_blank" rel="noopener">
                  Open full size<span className="sr-only"> (opens in a new tab)</span>
                </a>
                <button type="button" className={styles.close} onClick={() => dialog.current?.close()}>
                  Close
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}

/** Wheel, arrow keys and swipes to the side, while a picture is open. */
function listen(turn: (by: Turn) => void): () => void {
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let memory: WheelMemory = { turned: 0, felt: 0 };
  let finger: { x: number; y: number } | null = null;
  const tell = (by: Turn) => by !== 0 && turn(by);

  document.addEventListener(
    "wheel",
    (event) => {
      const result = wheelTurn(memory, event, Date.now());
      memory = result.memory;
      tell(result.turn);
    },
    options,
  );
  document.addEventListener(
    "touchstart",
    ({ touches }) => {
      // Two fingers, or a picture made larger with them: that isn't a swipe.
      const isOne = touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.01;
      finger = isOne ? { x: touches[0].clientX, y: touches[0].clientY } : null;
    },
    options,
  );
  document.addEventListener(
    "touchend",
    ({ changedTouches }) => {
      if (finger) {
        const [dx, dy] = [changedTouches[0].clientX - finger.x, changedTouches[0].clientY - finger.y];
        tell(Math.abs(dx) > Math.abs(dy) ? swipeTurn(dx, 0) : 0);
      }
      finger = null;
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        tell(keyTurn(event.key));
      }
    },
    options,
  );
  return () => controller.abort();
}
