// @vitest-environment jsdom
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PictureSet } from "./picture-set";

beforeEach(() => {
  // jsdom has no dialogs yet.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(cleanup);

const picture = (name: string) => ({ src: `/${name}-small.webp`, width: 1600, height: 1000, alt: `The ${name} page`, href: `/${name}.png` });

function set(...names: string[]) {
  return render(
    <PictureSet name="DevvStack" pictures={names.map(picture)}>
      {names.map((name, index) => (
        <a key={name} href={`/${name}.png`} data-picture={index}>
          <b>{name}</b>
        </a>
      ))}
      <a href="#folder">A folder</a>
    </PictureSet>,
  );
}

const dialog = () => document.querySelector("dialog");
const shown = () => dialog()?.querySelector("img")?.getAttribute("alt");
const open = (name: string) => fireEvent.click(screen.getByText(name));

describe("PictureSet", () => {
  it("opens the picture that was clicked, and loads no large one before", () => {
    set("home", "login", "staff");
    expect(dialog()?.open).toBe(false);
    expect(document.querySelector("img")).toBeNull();

    open("login");
    expect(dialog()?.open).toBe(true);
    expect(shown()).toBe("The login page");
    expect(dialog()?.textContent).toContain("2 of 3");
    expect(screen.getByRole("link", { name: /Open full size/ }).getAttribute("href")).toBe("/login.png");
  });

  it("leaves other links and clicks meant for a new tab alone", () => {
    set("home", "login");
    fireEvent.click(screen.getByText("home"), { ctrlKey: true });
    open("A folder");
    expect(dialog()?.open).toBe(false);
  });

  it("goes around with Next, Back and the arrow keys", () => {
    set("home", "login", "staff");
    open("staff");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(shown()).toBe("The home page");
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(shown()).toBe("The staff page");
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(shown()).toBe("The home page");
    fireEvent.keyDown(document, { key: "ArrowLeft" });
    expect(shown()).toBe("The staff page");
  });

  it("turns with the wheel and with a swipe to the side", () => {
    set("home", "login", "staff");
    open("home");
    fireEvent.wheel(document, { deltaY: 100 });
    expect(shown()).toBe("The login page");
    fireEvent.touchStart(document, { touches: [{ clientX: 200, clientY: 100 }] });
    fireEvent.touchEnd(document, { changedTouches: [{ clientX: 80, clientY: 110 }] });
    expect(shown()).toBe("The staff page");
    fireEvent.touchStart(document, { touches: [{ clientX: 100, clientY: 300 }] });
    fireEvent.touchEnd(document, { changedTouches: [{ clientX: 90, clientY: 100 }] });
    expect(shown()).toBe("The staff page");
  });

  it("closes by button or by a click beside the picture, and gives the focus back", () => {
    set("home", "login");
    open("login");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(dialog()?.open).toBe(false);
    expect(document.activeElement?.textContent).toBe("login");

    open("home");
    fireEvent.click(dialog() as HTMLDialogElement);
    expect(dialog()?.open).toBe(false);
  });

  it("has no Back and Next for one picture", () => {
    set("home");
    open("home");
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(dialog()?.textContent).not.toContain("1 of 1");
    fireEvent.keyDown(document, { key: "ArrowRight" });
    expect(shown()).toBe("The home page");
  });

  it("closes when the visitor leaves the page", () => {
    const { unmount } = set("home");
    open("home");
    const left = dialog();
    unmount();
    expect(left?.open).toBe(false);
  });

  it("is still closed when the visitor comes back before the browser reports that it was closed", () => {
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
    // Next.js keeps a page that was left, hidden.
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <PictureSet name="DevvStack" pictures={[picture("home")]}>
          <a href="/home.png" data-picture={0}>
            home
          </a>
        </PictureSet>
      </Activity>
    );
    const { rerender } = render(page("visible"));
    open("home");
    rerender(page("hidden"));
    expect(dialog()?.open).toBe(false);
    rerender(page("visible"));
    expect(dialog()?.open).toBe(false);
  });

  it("doesn't follow the link it answers", () => {
    set("home");
    const link = screen.getByText("home");
    const click = createEvent.click(link);
    fireEvent(link, click);
    expect(click.defaultPrevented).toBe(true);
  });

  it("stays open when it is opened again before the browser reports that it was closed", () => {
    // Real browsers close at once and send the event a moment later.
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
    };
    set("home", "login");
    open("home");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    open("login");
    fireEvent(dialog()!, new Event("close"));
    expect(dialog()?.open).toBe(true);
    expect(shown()).toBe("The login page");
  });
});
