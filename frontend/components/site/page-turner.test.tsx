// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as pageTurner from "./page-turner";

// jsdom has no layout: a text `width` px wide with a gap of 40, whose last line stands at `lastLine`.
let lastLine: number;
let width: number;
let measureAgain: () => void;
let PageTurner: typeof pageTurner.PageTurner;

class ResizeObserverStub {
  constructor(callback: () => void) {
    measureAgain = callback;
  }
  observe() {
    measureAgain();
  }
  disconnect() {}
}

beforeEach(async () => {
  lastLine = 940;
  width = 430;
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  // Browsers round this one.
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => Math.round(width));
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => new DOMRect(0, 0, width, 500));
  vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(500);
  Range.prototype.getClientRects = () => [{ left: 0, width: 400 }, { left: lastLine, width: 100 }] as unknown as DOMRectList;
  const computed = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element) => Object.defineProperty(computed(element), "columnGap", { value: "40px" }));
  // Where a text was left is kept for the whole visit: a new visit for every test.
  vi.resetModules();
  ({ PageTurner } = await import("./page-turner"));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const text = () => (
  <PageTurner id="story" label="Story">
    <p>
      Words <a href="/about">a link</a> <input aria-label="field" />
    </p>
  </PageTurner>
);
const back = () => screen.getByRole<HTMLButtonElement>("button", { name: "Back" });
const next = () => screen.getByRole<HTMLButtonElement>("button", { name: "Next" });

describe("PageTurner", () => {
  it("counts the pages and starts on the first", () => {
    render(text());
    expect(screen.getByText("1 of 3")).toBeTruthy();
    expect(back().disabled).toBe(true);
    expect(next().disabled).toBe(false);
  });

  it("counts the last page when the box isn't a whole number of pixels wide", () => {
    width = 423.8;
    lastLine = 463.8;
    render(text());
    expect(screen.getByText("1 of 2")).toBeTruthy();
    cleanup();
    lastLine = 463.8 * 9 - 0.01;
    render(text());
    expect(screen.getByText("1 of 10")).toBeTruthy();
  });

  it("turns with the buttons and hands the focus over at the end", async () => {
    render(text());
    await userEvent.click(next());
    expect(screen.getByText("2 of 3")).toBeTruthy();
    await userEvent.click(next());
    expect(screen.getByText("3 of 3")).toBeTruthy();
    expect(next().disabled).toBe(true);
    expect(document.activeElement).toBe(back());
  });

  it("turns with the arrow keys, but not from a field or with Alt", async () => {
    render(text());
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByText("2 of 3")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowRight" });
    fireEvent.keyDown(document.body, { key: "ArrowRight", altKey: true });
    expect(screen.getByText("2 of 3")).toBeTruthy();
  });

  it("turns with the wheel", () => {
    render(text());
    fireEvent.wheel(screen.getByText(/Words/), { deltaY: 100 });
    expect(screen.getByText("2 of 3")).toBeTruthy();
  });

  it("ends a slide that still runs before it moves the box", async () => {
    render(text());
    await userEvent.click(next());
    // While the text slides the box is shorter, and the browser wouldn't scroll far enough.
    const view = document.querySelector<HTMLElement>("[data-view]")!;
    const scrolledAtCancel: number[] = [];
    const slide = { cancel: () => scrolledAtCancel.push(view.scrollLeft) };
    (view.firstElementChild as HTMLElement).getAnimations = () => [slide as unknown as Animation];
    await userEvent.click(next());
    expect(scrolledAtCancel).toEqual([470]);
    expect(view.scrollLeft).toBe(940);
  });

  it("starts where the visitor left the same text", async () => {
    render(text());
    await userEvent.click(next());
    cleanup();
    render(text());
    expect(screen.getByText("2 of 3")).toBeTruthy();
  });

  it("has no buttons when the text fits on one page", () => {
    lastLine = 10;
    render(text());
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("stays at the same place in the text when the size changes", async () => {
    lastLine = 470 * 9;
    render(text());
    for (let turns = 0; turns < 5; turns++) {
      await userEvent.click(next());
    }
    expect(screen.getByText("6 of 10")).toBeTruthy();
    lastLine = 470 * 3;
    act(() => measureAgain());
    expect(screen.getByText("3 of 4")).toBeTruthy();
  });

  it("turns to the page the browser scrolled to, forward and back", () => {
    render(text());
    const view = screen.getByText(/Words/).parentElement?.parentElement as HTMLElement;
    fireEvent.scroll(view, { target: { scrollLeft: 900 } });
    expect(screen.getByText("3 of 3")).toBeTruthy();
    expect(view.scrollLeft).toBe(940);
    fireEvent.scroll(view, { target: { scrollLeft: 500 } });
    expect(screen.getByText("2 of 3")).toBeTruthy();
    fireEvent.scroll(view, { target: { scrollLeft: 480 } });
    expect(view.scrollLeft).toBe(470);
  });

  it("turns to the page of a link that gets the focus", () => {
    render(text());
    const link = screen.getByRole("link");
    link.getBoundingClientRect = () => ({ left: 950 }) as DOMRect;
    act(() => link.focus());
    expect(screen.getByText("3 of 3")).toBeTruthy();
  });
});
