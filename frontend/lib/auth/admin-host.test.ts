import { describe, expect, it } from "vitest";
import { adminOrigin, isAdminHost, siteOrigin } from "@/lib/auth/admin-host";

it.each([
  ["admin.example.com", true],
  ["admin.localhost:3000", true],
  ["example.com", false],
  ["administrator.example.com", false],
  ["my.admin.example.com", false],
  [null, false],
])("knows the admin's host (%s)", (host, expected) => {
  expect(isAdminHost(host)).toBe(expected);
});

describe("adminOrigin", () => {
  it.each([
    ["https:", "example.com", "https://admin.example.com"],
    ["https:", "www.example.com", "https://admin.example.com"],
    ["http:", "localhost:3000", "http://admin.localhost:3000"],
  ])("puts admin. in front (%s//%s)", (protocol, host, expected) => {
    expect(adminOrigin(protocol, host)).toBe(expected);
  });

  it.each(["127.0.0.1:3000", "", null])("has none for %j", (host) => {
    expect(adminOrigin("http:", host)).toBeNull();
  });
});

it("finds the way back to the site", () => {
  expect(siteOrigin("https:", "admin.example.com")).toBe("https://example.com");
  expect(siteOrigin("http:", "admin.localhost:3000")).toBe("http://localhost:3000");
});
