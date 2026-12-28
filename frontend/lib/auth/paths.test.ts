import { describe, expect, it } from "vitest";
import { ADMIN_HOME, fromAdminFolder, isInAdminFolder, LOGIN_PATH, safeNextPath, toAdminFolder } from "@/lib/auth/paths";

describe("safeNextPath", () => {
  it.each(["/", "/projects", "/projects?status=draft", "/blog/posts/3", "/logins"])("keeps an admin path (%s)", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    null,
    undefined,
    42,
    "",
    "projects",
    "https://evil.example/projects",
    "//evil.example/projects",
    "/projects//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/ projects",
    LOGIN_PATH,
    `${LOGIN_PATH}?next=/projects`,
    `${LOGIN_PATH}/forgot`,
  ])("falls back to the dashboard for %j", (next) => {
    expect(safeNextPath(next)).toBe(ADMIN_HOME);
  });
});

describe("the folder behind the addresses", () => {
  it.each([
    ["/", "/admin"],
    ["/login", "/admin/login"],
    ["/projects/3", "/admin/projects/3"],
  ])("finds the page of %s and back", (address, page) => {
    expect(toAdminFolder(address)).toBe(page);
    expect(fromAdminFolder(page)).toBe(address);
  });

  it("leaves other addresses alone", () => {
    expect(isInAdminFolder("/administrator")).toBe(false);
    expect(fromAdminFolder("/administrator")).toBe("/administrator");
    expect(fromAdminFolder("/projects")).toBe("/projects");
  });
});
