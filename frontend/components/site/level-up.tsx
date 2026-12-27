"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const PROJECTS = "/projects";

// The list of projects as the visitor last filtered it. Kept outside the components: the list
// itself may be gone by the time a project's page needs it.
let lastList: string | null = null;

/** Tells LevelUp which list of projects the visitor is looking at. */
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

/** Escape goes one step up, unless it closes something or the visitor is in a field. */
export function LevelUp({ to }: { to: string }) {
  const router = useRouter();

  useEffect(() => {
    function goUp(event: KeyboardEvent) {
      if (event.key === "Escape" && !isTaken(event)) {
        router.push(to === PROJECTS ? (lastList ?? to) : to);
      }
    }
    document.addEventListener("keydown", goUp);
    return () => document.removeEventListener("keydown", goUp);
  }, [router, to]);

  return null;
}
