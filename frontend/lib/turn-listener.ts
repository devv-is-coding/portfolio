import { keyTurn, swipeTurn, type Turn, type WheelMemory, wheelTurn } from "./page-turner";

type TurnEvent = WheelEvent | TouchEvent | KeyboardEvent;

type TurnListener = {
  /** Turns a page or picture, and says whether there was one to turn. */
  turn: (by: Turn, target: EventTarget | null) => boolean;
  /** Whether the visitor means the pages with this, and not a field for example. */
  isMeant?: (event: TurnEvent) => boolean;
  /** Only swipes to the side turn, not those up and down. */
  isSidewaysOnly?: boolean;
};

/** Turns by wheel, arrow keys and swipes anywhere on the page. Returns how to stop. */
export function listenForTurns({ turn, isMeant = () => true, isSidewaysOnly = false }: TurnListener): () => void {
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let memory: WheelMemory = { turned: 0, felt: 0 };
  let finger: { x: number; y: number } | null = null;
  const tell = (by: Turn, { target }: TurnEvent) => by !== 0 && turn(by, target);

  document.addEventListener(
    "wheel",
    (event) => {
      if (isMeant(event)) {
        const result = wheelTurn(memory, event, Date.now());
        memory = result.memory;
        tell(result.turn, event);
      }
    },
    options,
  );
  document.addEventListener(
    "touchstart",
    ({ touches }) => {
      // Two fingers, or a page made larger with them: that isn't a swipe.
      const isOne = touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.01;
      finger = isOne ? { x: touches[0].clientX, y: touches[0].clientY } : null;
    },
    options,
  );
  document.addEventListener(
    "touchend",
    (event) => {
      if (finger && isMeant(event)) {
        const [dx, dy] = [event.changedTouches[0].clientX - finger.x, event.changedTouches[0].clientY - finger.y];
        if (!isSidewaysOnly || Math.abs(dx) > Math.abs(dy)) {
          tell(swipeTurn(dx, dy), event);
        }
      }
      finger = null;
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      const isTaken = event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (!isTaken && isMeant(event) && tell(keyTurn(event.key), event)) {
        event.preventDefault();
      }
    },
    { signal: controller.signal },
  );
  return () => controller.abort();
}
