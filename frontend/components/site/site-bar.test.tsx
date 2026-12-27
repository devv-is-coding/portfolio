// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteBar } from "./site-bar";

const address = vi.hoisted(() => ({ pathname: "/projects/some-project" }));
vi.mock("next/navigation", () => ({ usePathname: () => address.pathname }));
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

afterEach(() => {
  cleanup();
  address.pathname = "/projects/some-project";
});

const menuButton = () => screen.getByRole("button");
const isOpen = () => menuButton().getAttribute("aria-expanded") === "true";

describe("SiteBar", () => {
  it("opens and closes the menu with its button", async () => {
    const user = userEvent.setup();
    render(<SiteBar />);
    expect([menuButton().textContent, isOpen()]).toEqual(["Menu", false]);

    await user.click(menuButton());
    expect([menuButton().textContent, isOpen()]).toEqual(["Close", true]);

    await user.click(menuButton());
    expect([menuButton().textContent, isOpen()]).toEqual(["Menu", false]);
  });

  it("closes with Escape and gives the focus back to the button", async () => {
    const user = userEvent.setup();
    render(<SiteBar />);
    await user.click(menuButton());
    screen.getByRole("link", { name: "About me" }).focus();

    await user.keyboard("{Escape}");

    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(menuButton());
  });

  it("closes when a link is chosen", async () => {
    const user = userEvent.setup();
    render(<SiteBar />);
    await user.click(menuButton());

    await user.click(screen.getByRole("link", { name: "About me" }));

    expect(isOpen()).toBe(false);
  });

  it.each(["popstate", "pagehide"])("closes when the visitor leaves another way (%s)", async (event) => {
    const user = userEvent.setup();
    render(<SiteBar />);
    await user.click(menuButton());

    window.dispatchEvent(new Event(event));

    await waitFor(() => expect(isOpen()).toBe(false));
  });

  it("marks the page the visitor is in, and only that one", () => {
    render(<SiteBar />);
    const links = within(screen.getByRole("navigation", { name: "Pages" })).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Home", "Projects", "About me", "Writing", "Get in touch"]);
    expect(links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.textContent)).toEqual(["Projects"]);
  });

  it("knows the home page, where the board hides it", () => {
    address.pathname = "/";
    const { container, rerender } = render(<SiteBar />);
    expect(container.querySelector("[data-home]")).not.toBeNull();

    address.pathname = "/about";
    rerender(<SiteBar key="about" />);
    expect(container.querySelector("[data-home]")).toBeNull();
  });
});
