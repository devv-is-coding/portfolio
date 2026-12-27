"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const PROJECTS = "/projects";

// The list of projects as the visitor last filtered it. Kept outside the components: the list
// itself may be gone by the time a project's page needs it.
let lastList: string | null = null;

/** Tells EscapeKey which list of projects the visitor is looking at. */
export function RememberList({ href }: { href: string }) {
  useEffect(() => {
    lastList = href;
  }, [href]);
  return null;
}

function isTaken(event: KeyboardEvent): boolean {
  const target = event.target instanceof Element ? event.target : null;
  return (
    event.defaultPrevented ||
    event.isComposing ||
    Boolean(target?.closest("input, textarea, select, [contenteditable]")) ||
    document.querySelector("dialog[open]") !== null
  );
}

/** Where the page on screen says it belongs (level-up.tsx). Pages that were left stay in the document, hidden. */
function levelAbove(): string | undefined {
  const markers = document.querySelectorAll<HTMLElement>("[data-level-up]");
  return [...markers].find((marker) => marker.parentElement?.checkVisibility())?.dataset.levelUp;
}

/** Escape goes one step up, unless it closes something or the visitor is in a field. Once, in the frame. */
export function EscapeKey() {
  const router = useRouter();

  useEffect(() => {
    function goUp(event: KeyboardEvent) {
      const above = event.key === "Escape" && !isTaken(event) ? levelAbove() : undefined;
      if (above) {
        router.push(above === PROJECTS ? (lastList ?? above) : above);
      }
    }
    document.addEventListener("keydown", goUp);
    return () => document.removeEventListener("keydown", goUp);
  }, [router]);

  return null;
}
