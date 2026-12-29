import { startMotionWatch } from "@/lib/motion-watch";

/**
 * Starts what the device's level (lib/motion-level.ts) needs: the measuring, and on the level
 * high what follows the mouse, which loads when a mouse first moves. Until the signal ends it.
 */
export function startMotion(signal: AbortSignal) {
  const { level, levelFrom } = document.documentElement.dataset;
  const main = document.getElementById("main");
  if (signal.aborted || !main || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  if (levelFrom !== "asked") {
    startMotionWatch(main, signal);
  }
  if (level !== "high") {
    return;
  }
  const load = ({ pointerType }: PointerEvent) => {
    if (pointerType === "mouse") {
      window.removeEventListener("pointermove", load);
      void import("@/lib/pointer-depth").then(({ startPointerDepth }) => startPointerDepth(signal));
    }
  };
  window.addEventListener("pointermove", load, { passive: true, signal });
}
