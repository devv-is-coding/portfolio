"use client";

import { useSyncExternalStore } from "react";
import { formatLocalTime } from "@/lib/format";
import { SITE } from "@/lib/site";

const RENEW_MS = 20_000;

function everyFewSeconds(renew: () => void): () => void {
  const timer = setInterval(renew, RENEW_MS);
  return () => clearInterval(timer);
}

/** The time where the owner lives. Empty until the page runs: the server's would be an old one. */
export function LocalTime() {
  return useSyncExternalStore(
    everyFewSeconds,
    () => formatLocalTime(new Date(), SITE.timeZone),
    () => "",
  );
}
