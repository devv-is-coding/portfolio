"use client";

import { type ReactNode, useRef } from "react";

type MediaDialogProps = {
  /** The tile: what the button shows (`MediaTile`). */
  tile: ReactNode;
  /** The dialog's heading, for screen readers and the top of the dialog. */
  title: string;
  /** The picture, large. */
  picture: ReactNode;
  /** Beside it: details and forms. */
  children: ReactNode;
};

/**
 * One file as a tile; a click opens it large, with its forms beside it, in a modal (the
 * browser's own <dialog>: Escape closes it, focus stays inside). Pictures inside load only when
 * shown, so many tiles cost nothing until one is looked at.
 */
export function MediaDialog({ tile, title, picture, children }: MediaDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="group flex w-full cursor-pointer flex-col gap-2 rounded-panel text-left"
      >
        {tile}
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        // A click on the backdrop lands on the <dialog> itself: close, like Escape.
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        className="m-auto max-h-[92svh] w-[min(72rem,calc(100vw-2rem))] overflow-y-auto rounded-card border border-line bg-ink p-0 text-paper backdrop:bg-ink/85 backdrop:backdrop-blur-sm"
      >
        <div className="flex flex-col gap-6 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="font-display text-2xl break-words">{title}</h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="shrink-0 cursor-pointer rounded-btn border border-line px-4 py-1.5 text-sm transition-colors hover:border-paper pointer-coarse:min-h-11"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
            {picture}
            <div className="flex flex-col gap-6">{children}</div>
          </div>
        </div>
      </dialog>
    </>
  );
}
