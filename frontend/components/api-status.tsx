"use client";

import { useEffect, useState } from "react";
import type { ServiceStatus } from "@/lib/api/status";

// Both parts that ask `/api/status`, in one file: the frame loads it on every page, so the error
// screens don't bring a second copy.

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

const OUTAGE_MESSAGES: Record<Exclude<ServiceStatus, "ok">, string> = {
  database_down: "My database is offline right now, so this can't load. Please check back in a few minutes.",
  api_down: "My server is offline right now, so this can't load. Please check back in a few minutes.",
};

type OutageMessageProps = {
  /** Shown while checking, and when the API and database are up (another kind of failure). */
  fallback: string;
  className?: string;
};

/**
 * Why something failed to load, in words a visitor understands: asks `/api/status` once and
 * says when the database or the server is offline. Only rendered by error screens.
 */
export function OutageMessage({ fallback, className }: OutageMessageProps) {
  const [status, setStatus] = useState<ServiceStatus>("ok");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/status", { cache: "no-store", signal: controller.signal })
      .then((response) => response.json() as Promise<{ status: ServiceStatus }>)
      .then((body) => setStatus(body.status))
      .catch(() => {
        // No answer from this site either: keep the fallback.
      });
    return () => controller.abort();
  }, []);

  return (
    <p role="status" className={className}>
      {status === "ok" ? fallback : OUTAGE_MESSAGES[status]}
    </p>
  );
}
