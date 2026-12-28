/** Cloudflare Turnstile in the browser: the letter's check that a person is writing. */

/** Public by design. Empty turns the check off; the API's TURNSTILE_SECRET_KEY belongs to it. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

/** The form field with Cloudflare's token. */
export const TURNSTILE_FIELD = "turnstile_token";

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type WidgetOptions = {
  sitekey: string;
  /** Out of sight unless Cloudflare wants the visitor to tick a box. */
  appearance: "interaction-only";
  /** 300 or 150 pixels wide. */
  size: "normal" | "compact";
  theme: "light";
  language: "en";
  callback: (token: string) => void;
  "expired-callback": () => void;
  /** Answering true says the error is dealt with here. */
  "error-callback": () => true;
  "before-interactive-callback": () => void;
  "after-interactive-callback": () => void;
};

export type Turnstile = {
  render: (box: HTMLElement, options: WidgetOptions) => string | null | undefined;
  remove: (widget: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;

/** Cloudflare's script, fetched once. A failed try can be repeated. */
export function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      loading = null;
      script.remove();
      reject(new Error("Turnstile didn't load"));
    };
    script.src = SCRIPT_URL;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}
