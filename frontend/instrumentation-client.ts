// Runs before React starts. Safari's engine crashes when a page leaves shortly after it came, or
// while a hover transition in it still runs (tried in WebKit 27.2). Without this function React
// changes pages at once, with no animation. Only Safari knows `hanging-punctuation`.
if (CSS.supports("hanging-punctuation", "first")) {
  Object.defineProperty(document, "startViewTransition", { value: undefined });
}
