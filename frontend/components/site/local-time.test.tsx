// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalTime } from "./local-time";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-26T02:05:30Z") });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("LocalTime", () => {
  it("is empty from the server: a page made in advance would show an old time", () => {
    expect(renderToString(<LocalTime />)).toBe("");
  });

  it("shows the owner's time and moves with the clock", () => {
    const { container } = render(<LocalTime />);
    expect(container.textContent).toMatch(/^10:05\sAM$/);

    act(() => vi.advanceTimersByTime(40_000));
    expect(container.textContent).toMatch(/^10:06\sAM$/);
  });
});
