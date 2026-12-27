"use client";

import { type MouseEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Turn } from "@/lib/page-turner";
import { listenForTurns } from "@/lib/turn-listener";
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
  // Stays after closing: the picture fades out with its window.
  const [at, setAt] = useState<number | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const picture = at === null ? undefined : pictures[at];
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
    setIsOpen(true);
    // Closed a moment ago, and the browser hasn't said so yet: the window is still filled.
    if (isOpen && !dialog.current?.open) {
      dialog.current?.showModal();
    }
  }

  const goBy = useCallback(
    (by: Turn) => {
      setAt((now) => (now === null ? null : (now + by + count) % count));
      return true;
    },
    [count],
  );

  function forget() {
    if (dialog.current?.open) {
      return;
    }
    setIsOpen(false);
    opener.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!isOpen || !element) {
      return;
    }
    element.showModal();
    // Also when the visitor goes to another page: Next.js keeps this one, hidden. The browser
    // reports the closing a moment later, and the visitor may be back by then.
    return () => {
      element.close();
      setIsOpen(false);
    };
  }, [isOpen]);

  useEffect(() => (isOpen && count > 1 ? listenForTurns({ turn: goBy, isSidewaysOnly: true }) : undefined), [isOpen, count, goBy]);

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
