// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startPointerDepth, tilt } from "@/lib/pointer-depth";

const { dataset } = document.documentElement;
let mouse = new AbortController();

function point(target: Element, x: number, y: number, pointerType = "mouse") {
  const event = new MouseEvent("pointermove", { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  target.dispatchEvent(event);
}
const get = (id: string) => document.getElementById(id) as HTMLElement;

beforeEach(() => {
  // One change per frame: here every frame comes at once.
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => {
    run(0);
    return 0;
  });
  dataset.level = "high";
  document.body.innerHTML = `
    <a id="one" data-tilt><b id="name">One</b></a><a id="two" data-tilt></a><p id="text"></p>
    <h1 id="headline" data-depth="-3"></h1><img id="portrait" data-depth="8" alt="">`;
  for (const id of ["one", "two"]) {
    get(id).getBoundingClientRect = () => new DOMRect(100, 100, 200, 100);
  }
  mouse = new AbortController();
  startPointerDepth(mouse.signal);
});
afterEach(() => {
  mouse.abort();
  vi.unstubAllGlobals();
});

describe("tilt", () => {
  it("is flat in the middle and never more than 3 degrees", () => {
    expect(tilt(0.5, 0.5)).toEqual({ rotateX: 0, rotateY: 0 });
    expect(tilt(0, 0)).toEqual({ rotateX: 3, rotateY: -3 });
    expect(tilt(1, 1)).toEqual({ rotateX: -3, rotateY: 3 });
    expect(tilt(7, -7)).toEqual({ rotateX: 3, rotateY: 3 });
  });
});

describe("startPointerDepth", () => {
  it("tilts the box under the mouse, and only that one", () => {
    point(get("name"), 300, 150);
    expect(get("one").style.transform).toContain("rotateY(3deg)");
    expect(get("one").style.getPropertyValue("--light-x")).toBe("200px");
    expect(get("one").dataset.lightOn).toBe("");

    point(get("two"), 110, 110);
    expect(get("one").style.transform).toBe("");
    expect(get("one").dataset.lightOn).toBeUndefined();
    expect(get("two").style.transform).toContain("rotate");

    point(get("text"), 10, 10);
    expect(get("two").style.transform).toBe("");
  });

  it("moves the portrait and the headline against each other", () => {
    point(get("text"), window.innerWidth, 0);
    expect(get("portrait").style.translate).toBe("8px -8px");
    expect(get("headline").style.translate).toBe("-3px 3px");
  });

  it("does nothing for a finger", () => {
    point(get("one"), 300, 150, "touch");
    expect(get("one").style.transform).toBe("");
  });

  it.each(["pointerdown", "site:page-change"])("sets everything flat on %s", (name) => {
    point(get("one"), 300, 150);
    window.dispatchEvent(new Event(name));
    expect(get("one").style.transform).toBe("");
  });

  it("ends flat, and doesn't listen any more", () => {
    point(get("one"), 300, 150);
    mouse.abort();
    expect(get("one").style.transform).toBe("");
    expect(get("portrait").style.translate).toBe("");
    point(get("one"), 300, 150);
    expect(get("one").style.transform).toBe("");
  });

  it("stays flat once the level is lower", () => {
    point(get("one"), 300, 150);
    dataset.level = "medium";
    point(get("one"), 290, 150);
    expect(get("one").style.transform).toBe("");
    expect(get("portrait").style.translate).toBe("");
  });
});
