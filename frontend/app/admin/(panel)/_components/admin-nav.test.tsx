// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminMenu } from "./admin-nav";

const { page, unreadMessageCount } = vi.hoisted(() => ({ page: { path: "/" }, unreadMessageCount: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("../_lib/unread", () => ({ unreadMessageCount }));

const menu = () => <AdminMenu brand="Site" logout={vi.fn()} />;

beforeEach(() => {
  page.path = "/";
  unreadMessageCount.mockResolvedValue(0);
  localStorage.clear();
});
afterEach(cleanup);

describe("AdminMenu", () => {
  it("marks the section the page belongs to", () => {
    page.path = "/projects/7";
    render(menu());

    const current = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Projects"]);
  });

  const shown = () => screen.getAllByRole("link").map((link) => link.textContent);
  const group = (name: string) => screen.getByRole("button", { name });

  it("shows only the group the page belongs to", () => {
    page.path = "/admin/blog/tags";
    render(menu());

    expect(shown()).toEqual(["Dashboard", "Messages", "Posts", "Categories", "Tags"]);
    expect(group("Blog").getAttribute("aria-expanded")).toBe("true");
    expect(group("Site").getAttribute("aria-expanded")).toBe("false");
  });

  it("opens one group at a time, and closes it again", async () => {
    render(menu());
    expect(shown()).toEqual(["Dashboard", "Messages"]);

    await userEvent.click(group("Blog"));
    await userEvent.click(group("Site"));
    expect(shown()).toEqual(["Dashboard", "Messages", "Media", "Settings", "Password"]);

    await userEvent.click(group("Site"));
    expect(shown()).toEqual(["Dashboard", "Messages"]);
  });

  it("goes back to the page's own group once another page is there", async () => {
    const { rerender } = render(menu());
    await userEvent.click(group("Portfolio"));

    page.path = "/admin/media";
    rerender(menu());
    expect(shown()).toEqual(["Dashboard", "Messages", "Media", "Settings", "Password"]);
  });

  it("folds to its icons, keeps the names for screen readers and remembers it", async () => {
    const { unmount } = render(menu());
    const fold = () => screen.getByRole("button", { name: "Show icons only" });
    await userEvent.click(fold());
    expect(fold().getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("link", { name: "Dashboard" }).title).toBe("Dashboard");

    unmount();
    render(menu());
    expect(fold().getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(fold());
    expect(fold().getAttribute("aria-pressed")).toBe("false");
  });

  it("says how many messages are unread", async () => {
    unreadMessageCount.mockResolvedValue(3);
    render(menu());

    expect(await screen.findByRole("link", { name: /^Messages ?\(3 unread\)/ })).toBeTruthy();
  });

  it("opens on a phone and closes once another page is there", async () => {
    const { rerender } = render(menu());
    const button = screen.getByRole("button", { name: "Menu" });

    await userEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");

    page.path = "/skills";
    rerender(menu());
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });
});
