import { useCallback, useSyncExternalStore } from "react";

const KEY = "admin:narrow-menu";
const CHANGED = "admin:narrow-menu-changed";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** Whether the menu shows icons only. The browser remembers it. */
export function useNarrowMenu(): [boolean, () => void] {
  const isNarrow = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) !== null,
    () => false,
  );
  const toggle = useCallback(() => {
    if (localStorage.getItem(KEY) === null) {
      localStorage.setItem(KEY, "1");
    } else {
      localStorage.removeItem(KEY);
    }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [isNarrow, toggle];
}
