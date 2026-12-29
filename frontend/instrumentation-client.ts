import { PAGE_CHANGE_EVENT } from "@/lib/motion-level";

// Runs before React starts. Safari's engine crashes when a page leaves shortly after it came, or
// while a hover transition in it still runs (tried in WebKit 27.2). Without this function React
// changes pages at once, and the style sheet fades them in. Only Safari knows `hanging-punctuation`.
if (CSS.supports("hanging-punctuation", "first")) {
  Object.defineProperty(document, "startViewTransition", { value: undefined });
}

/** Next.js calls this when a visitor goes to another page. "fade": the style sheet fades it in (globals.css). */
export function onRouterTransitionStart() {
  document.documentElement.dataset.moved = typeof document.startViewTransition === "function" ? "" : "fade";
  window.dispatchEvent(new Event(PAGE_CHANGE_EVENT));
}
