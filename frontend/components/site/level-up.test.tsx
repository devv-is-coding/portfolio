// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as levelUp from "./level-up";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/about" }));

let LevelUp: typeof levelUp.LevelUp;
let RememberList: typeof levelUp.RememberList;

beforeEach(async () => {
  // The last list is kept for the whole visit: a new visit for every test.
  vi.resetModules();
  ({ LevelUp, RememberList } = await import("./level-up"));
});

afterEach(() => {
  cleanup();
  push.mockReset();
});

describe("LevelUp", () => {
  it("goes one step up with Escape", async () => {
    render(<LevelUp to="/blog" />);
    await userEvent.keyboard("{Escape}");
    expect(push.mock.calls).toEqual([["/blog"]]);
  });

  it("goes back to the list of projects as it was last filtered", async () => {
    render(<RememberList href="/projects?type=hobby" />);
    render(<LevelUp to="/projects" />);
    await userEvent.keyboard("{Escape}");
    expect(push.mock.calls).toEqual([["/projects?type=hobby"]]);
  });

  it("leaves other keys alone", async () => {
    render(<LevelUp to="/" />);
    await userEvent.keyboard("a{Enter}{ArrowLeft}");
    expect(push).not.toHaveBeenCalled();
  });

  it.each([
    ["a field", <input key="field" aria-label="target" />],
    ["a text area", <textarea key="area" aria-label="target" />],
    ["a list to pick from", <select key="list" aria-label="target" />],
  ])("does nothing while the visitor is in %s", async (_, field) => {
    render(
      <>
        {field}
        <LevelUp to="/" />
      </>,
    );
    screen.getByLabelText("target").focus();
    await userEvent.keyboard("{Escape}");
    expect(push).not.toHaveBeenCalled();
  });

  it("does nothing while a dialog is open", async () => {
    render(
      <>
        <dialog open>A picture</dialog>
        <LevelUp to="/" />
      </>,
    );
    await userEvent.keyboard("{Escape}");
    expect(push).not.toHaveBeenCalled();
  });

  it("only closes the menu when that is open", async () => {
    const { SiteBar } = await import("./site-bar");
    render(
      <>
        <LevelUp to="/" />
        <SiteBar />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));

    await userEvent.keyboard("{Escape}");
    expect(push).not.toHaveBeenCalled();

    await userEvent.keyboard("{Escape}");
    expect(push).toHaveBeenCalledOnce();
  });
});
