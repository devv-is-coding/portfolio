"use client";

import { useEffect } from "react";

const SEEN_KEY = "portfolio:awake";
// The status route gives the API 10 s (lib/api/status.ts); after that the request is dropped.
const TIMEOUT_MS = 12_000;
const IDLE_MS = 1500;

let asked = false;

/** Whether this is the visit's first page. Private windows may block the storage: then every
 * page load counts as one, which does no harm. */
function isFirstPage(): boolean {
  if (asked) {
    return false;
  }
  asked = true;
  try {
    const isNew = sessionStorage.getItem(SEEN_KEY) === null;
    sessionStorage.setItem(SEEN_KEY, "1");
    return isNew;
  } catch {
    return true;
  }
}

/**
 * Wakes the API and its database once per visit: both sleep when nobody uses them, and the
 * letter on the contact page should be sent quickly. The pages themselves never wait for it,
 * so it goes out after they have loaded and says nothing when it fails.
 */
export function WakeUp() {
  useEffect(() => {
    if (!isFirstPage()) {
      return;
    }
    setTimeout(() => {
      fetch("/api/status", { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) })
        // Read, or the request stays open in Chrome.
        .then((response) => response.text())
        .catch(() => {});
    }, IDLE_MS);
  }, []);
  return null;
}
