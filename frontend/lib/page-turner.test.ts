import { describe, expect, it } from "vitest";
import { keyTurn, pageAt, swipeTurn, wheelTurn } from "./page-turner";

describe("pageAt", () => {
  it("tells the page of a line from its distance to the text's left edge", () => {
    expect([0, 428, 470, 941, 1411].map((x) => pageAt(x, { width: 430, gap: 40 }))).toEqual([0, 0, 1, 2, 3]);
  });

  it("is the first page before the text has a size", () => {
    expect(pageAt(100, { width: 0, gap: 0 })).toBe(0);
  });
});

describe("wheelTurn", () => {
  const down = { deltaX: 0, deltaY: 100, ctrlKey: false };

  it("turns once for one movement, however long the touchpad keeps sending", () => {
    expect(wheelTurn({ turned: 0, felt: 0 }, down, 1000)).toEqual({ turn: 1, memory: { turned: 1000, felt: 1000 } });
    expect(wheelTurn({ turned: 1000, felt: 1000 }, down, 1100)).toEqual({ turn: 0, memory: { turned: 1000, felt: 1100 } });
  });

  it("turns again for the next notch after a pause, or when a movement goes on and on", () => {
    expect(wheelTurn({ turned: 1000, felt: 1100 }, down, 1300).turn).toBe(1);
    expect(wheelTurn({ turned: 1000, felt: 1750 }, down, 1850).turn).toBe(1);
  });

  it("leaves zooming and tiny movements alone", () => {
    expect(wheelTurn({ turned: 0, felt: 0 }, { ...down, ctrlKey: true }, 1000).turn).toBe(0);
    expect(wheelTurn({ turned: 0, felt: 0 }, { ...down, deltaY: 5 }, 1000).turn).toBe(0);
  });

  it("turns back for a movement to the left", () => {
    expect(wheelTurn({ turned: 0, felt: 0 }, { deltaX: -60, deltaY: 10, ctrlKey: false }, 1000).turn).toBe(-1);
  });
});

describe("swipeTurn and keyTurn", () => {
  it("turns forward for a swipe to the left or up, from 45 px", () => {
    expect([swipeTurn(-60, 5), swipeTurn(60, 5), swipeTurn(5, -60), swipeTurn(30, 30)]).toEqual([1, -1, 1, 0]);
  });

  it("knows the keys that turn", () => {
    expect(["ArrowRight", "PageDown", "ArrowLeft", "PageUp", "a"].map(keyTurn)).toEqual([1, 1, -1, -1, 0]);
  });
});
