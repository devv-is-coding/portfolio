"use client";

import { type FocusEvent, type PointerEvent, type ReactNode, useLayoutEffect, useRef } from "react";

/** Marks what belongs to the skill or project at `target` (null: nothing). */
function mark(root: HTMLElement, target: EventTarget | null) {
  const element = target instanceof Element ? target : null;
  const skill = element?.closest<HTMLElement>("[data-skill]")?.dataset.skill;
  const used = element?.closest<HTMLElement>("[data-skills]")?.dataset.skills?.split(" ") ?? [];

  let isUsed = false;
  for (const project of root.querySelectorAll<HTMLElement>("[data-skills]")) {
    const isLit = skill !== undefined && (project.dataset.skills?.split(" ").includes(skill) ?? false);
    project.toggleAttribute("data-lit", isLit);
    isUsed ||= isLit;
  }
  for (const item of root.querySelectorAll<HTMLElement>("[data-skill]")) {
    item.toggleAttribute("data-lit", used.includes(item.dataset.skill ?? ""));
  }
  root.querySelector("[data-project-row]")?.toggleAttribute("data-pointing", isUsed);
}

/**
 * Shows on the board what was built with what. Point at a skill (`data-skill`) and the
 * projects that use it stay bright; point at a project (`data-skills`) and its skills turn
 * gold. Focus from the keyboard counts as pointing. The marks are attributes (`data-lit`,
 * `data-pointing` on the row of projects), so nothing is rendered again.
 */
export function SkillHints({ className, children }: { className?: string; children: ReactNode }) {
  const board = useRef<HTMLDivElement>(null);

  // The page stays in the document, hidden, when a project opens: it comes back unmarked.
  useLayoutEffect(() => {
    const root = board.current;
    return () => {
      if (root) {
        mark(root, null);
      }
    };
  }, []);

  function show(target: EventTarget | null) {
    if (board.current) {
      mark(board.current, target);
    }
  }

  return (
    <div
      ref={board}
      className={className}
      onPointerOver={(event: PointerEvent) => event.pointerType !== "touch" && show(event.target)}
      onPointerLeave={() => show(null)}
      onFocus={(event: FocusEvent) => show(event.target)}
      onBlur={() => show(null)}
    >
      {children}
    </div>
  );
}
