// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileNav } from "./mobile-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/projects/marathon-timing" }));
// A plain link that doesn't leave the page, like Next's own: the real one needs the App
// Router, which a component test doesn't have.
vi.mock("next/link", () => ({
  default: ({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
      {...props}
    />
  ),
}));

afterEach(cleanup);

function menuButton(): HTMLElement {
  return screen.getByRole("button", { name: /menu/i });
}

describe("MobileNav", () => {
  it("starts closed", () => {
    render(<MobileNav />);

    expect(menuButton().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });

  it("opens with the button and marks the current section", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);

    await user.click(menuButton());

    expect(menuButton().getAttribute("aria-expanded")).toBe("true");
    expect(menuButton().textContent).toContain("Close menu");
    const nav = screen.getByRole("navigation", { name: "Main" });
    const current = nav.querySelector('[aria-current="page"]');
    expect(current?.textContent).toBe("Projects"); // a project page is under Projects
  });

  it("closes with Escape", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);
    await user.click(menuButton());

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
    expect(menuButton().getAttribute("aria-expanded")).toBe("false");
  });

  it("closes when a link is chosen", async () => {
    const user = userEvent.setup();
    render(<MobileNav />);
    await user.click(menuButton());

    await user.click(screen.getByRole("link", { name: "About" }));

    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });
});
