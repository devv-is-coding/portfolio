import { startMotionWatch } from "@/lib/motion-watch";

/** Starts the measuring that corrects the device's level (lib/motion-level.ts), until the signal ends it. */
export function startMotion(signal: AbortSignal) {
  const main = document.getElementById("main");
  if (signal.aborted || !main || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  if (document.documentElement.dataset.levelFrom !== "asked") {
    startMotionWatch(main, signal);
  }
}
