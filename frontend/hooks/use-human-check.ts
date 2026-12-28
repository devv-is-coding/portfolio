import { type RefObject, useEffect, useRef, useState } from "react";
import { loadTurnstile, TURNSTILE_FIELD, TURNSTILE_SITE_KEY } from "@/lib/turnstile";

// Long enough to notice Cloudflare's box and tick it.
const PATIENCE_MS = 30_000;
const BOX_WIDTH = 300;

/**
 * Cloudflare's check that a person fills in the form. It starts when they begin to write, so a
 * visitor who only looks loads nothing from Cloudflare, and has mostly finished before they send.
 * Without a site key there is no check. `box` is where Cloudflare may show its checkbox.
 */
export function useHumanCheck(box: RefObject<HTMLElement | null>) {
  const token = useRef<string | null>(null);
  // Off before it starts and after it failed, which may be before anybody waits for it.
  const isRunning = useRef(false);
  const waiting = useRef<(() => void) | null>(null);
  // Every round is a new widget with a new token; before the first there is none.
  const [round, setRound] = useState(0);
  const [needsVisitor, setNeedsVisitor] = useState(false);

  useEffect(() => {
    if (!round) {
      return;
    }
    let isOver = false;
    let remove = () => {};
    const settle = (value: string | null) => {
      if (!isOver) {
        token.current = value;
        isRunning.current = value !== null;
        waiting.current?.();
      }
    };
    loadTurnstile().then(
      (turnstile) => {
        if (isOver || !box.current) {
          return;
        }
        const widget = turnstile.render(box.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          // Only the narrowest phones have no room for the wide one.
          size: (box.current.parentElement?.clientWidth ?? BOX_WIDTH) < BOX_WIDTH ? "compact" : "normal",
          theme: "light",
          language: "en",
          callback: settle,
          "expired-callback": () => {
            token.current = null;
          },
          "error-callback": () => {
            settle(null);
            return true;
          },
          "before-interactive-callback": () => setNeedsVisitor(true),
          "after-interactive-callback": () => setNeedsVisitor(false),
        });
        if (widget) {
          remove = () => turnstile.remove(widget);
        }
      },
      () => settle(null),
    );
    return () => {
      isOver = true;
      token.current = null;
      setNeedsVisitor(false);
      remove();
    };
  }, [box, round]);

  return {
    /** Cloudflare wants the visitor to tick its box. */
    needsVisitor,
    /** Call when the visitor begins to write, and before sending. Never inside a form action:
     *  React would hold the update back until the action is over. */
    start() {
      if (TURNSTILE_SITE_KEY && !isRunning.current) {
        isRunning.current = true;
        setRound((now) => now + 1);
      }
    },
    /** Waits for the token and adds it to the form data; false when there is none to be had. */
    async attach(formData: FormData): Promise<boolean> {
      if (!TURNSTILE_SITE_KEY) {
        return true;
      }
      if (token.current === null && isRunning.current) {
        await new Promise<void>((resolve) => {
          waiting.current = resolve;
          setTimeout(resolve, PATIENCE_MS);
        });
        waiting.current = null;
      }
      if (token.current === null) {
        return false;
      }
      formData.set(TURNSTILE_FIELD, token.current);
      return true;
    },
    /** A token works once: get another for the next try. */
    renew() {
      if (isRunning.current) {
        setRound((now) => now + 1);
      }
    },
    /** The message is sent. */
    stop() {
      isRunning.current = false;
      setRound(0);
    },
  };
}
