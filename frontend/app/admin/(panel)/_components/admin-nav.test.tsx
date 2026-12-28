// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminMenu } from "./admin-nav";

const { page, unreadMessageCount } = vi.hoisted(() => ({ page: { path: "/" }, unreadMessageCount: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("../_lib/unread", () => ({ unreadMessageCount }));

const menu = () => <AdminMenu brand="Site" logout={<button type="button">Log out</button>} />;

beforeEach(() => {
  page.path = "/";
  unreadMessageCount.mockResolvedValue(0);
});
afterEach(cleanup);

describe("AdminMenu", () => {
  it("marks the section the page belongs to", () => {
    page.path = "/projects/7";
    render(menu());

    const current = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual(["Projects"]);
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
