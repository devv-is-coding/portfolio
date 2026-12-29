"use client";

import { useEffect } from "react";
import { PAGE_CHANGE_EVENT } from "@/lib/motion-level";

/**
 * Brings in lib/motion.ts when the visitor first scrolls, moves the mouse or goes to another
 * page: never with the page itself, whose scripts stay as few as they were. Once, in the frame.
 */
export function MotionLoader() {
  useEffect(() => {
    const isHere = new AbortController();
    const { signal } = isHere;
    let isAsked = false;
    const load = () => {
      if (!isAsked) {
        isAsked = true;
        void import("@/lib/motion").then(({ startMotion }) => startMotion(signal));
      }
    };
    for (const name of ["scroll", "pointermove", PAGE_CHANGE_EVENT]) {
      window.addEventListener(name, load, { signal });
    }
    return () => isHere.abort();
  }, []);
  return null;
}
