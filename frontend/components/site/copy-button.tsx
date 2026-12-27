"use client";

import { useEffect, useState } from "react";
import { SiteButton } from "./site-button";

const SAID_MS = 2000;

type CopyButtonProps = {
  text: string;
  /** The id of the element that shows the text: it gets selected where copying isn't allowed. */
  shownAt?: string;
  children: string;
};

/** Copies a text, and says that it did. */
export function CopyButton({ text, shownAt, children }: CopyButtonProps) {
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    const timer = said ? setTimeout(() => setSaid(null), SAID_MS) : undefined;
    return () => clearTimeout(timer);
  }, [said]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Copied");
    } catch {
      const shown = shownAt ? document.getElementById(shownAt) : null;
      if (shown) {
        getSelection()?.selectAllChildren(shown);
        setSaid("Selected: press Ctrl+C");
      }
    }
  }

  return (
    <SiteButton onClick={() => void copy()}>
      <span aria-live="polite">{said ?? children}</span>
    </SiteButton>
  );
}
