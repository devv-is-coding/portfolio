import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { refreshTokens } from "@/lib/auth/refresh";
import { needsRefresh } from "@/lib/auth/tokens";
import nextConfig from "./next.config";
import { config, proxy } from "./proxy";

vi.mock("@/lib/auth/refresh", () => ({ refreshTokens: vi.fn() }));
vi.mock("@/lib/auth/tokens", () => ({ needsRefresh: vi.fn() }));

const ADMIN = "https://admin.example.com";
const SITE = "https://example.com";
const SIGNED_IN = "pf_access=access; pf_refresh=refresh";

/** What the proxy does with a request: the page it opens, or where it sends the visitor. */
async function ask(address: string, cookie = "") {
  const response = await proxy(new NextRequest(address, { headers: { host: new URL(address).host, cookie } }));
  const rewrite = response.headers.get("x-middleware-rewrite");
  return {
    status: response.status,
    opens: rewrite && new URL(rewrite).pathname + new URL(rewrite).search,
    leadsTo: response.headers.get("location"),
    cookies: response.cookies.getAll().map(({ name, value }) => `${name}=${value}`),
  };
}

beforeEach(() => {
  vi.mocked(needsRefresh).mockImplementation((token) => !token);
  vi.mocked(refreshTokens).mockReset();
});

describe("on the admin's host", () => {
  it.each([
    ["/", "/admin"],
    ["/projects/3?tab=1", "/admin/projects/3?tab=1"],
  ])("opens the page at %s", async (address, page) => {
    expect(await ask(ADMIN + address, SIGNED_IN)).toMatchObject({ opens: page, leadsTo: null });
  });

  it.each(["/login", "/login/forgot", "/login/reset"])("opens %s without a session", async (address) => {
    expect((await ask(ADMIN + address)).opens).toBe(`/admin${address}`);
  });

  it("asks for a login, and remembers the page", async () => {
    expect((await ask(`${ADMIN}/`)).leadsTo).toBe(`${ADMIN}/login`);
    expect((await ask(`${ADMIN}/media?page=2`)).leadsTo).toBe(`${ADMIN}/login?next=%2Fmedia%3Fpage%3D2`);
  });

  it("skips the login page with a session", async () => {
    expect((await ask(`${ADMIN}/login`, SIGNED_IN)).leadsTo).toBe(`${ADMIN}/`);
  });

  it.each([
    ["/admin", "/"],
    ["/admin/projects?page=2", "/projects?page=2"],
    ["/admin//evil.example", "//evil.example"],
  ])("takes /admin out of the address (%s)", async (address, right) => {
    expect((await ask(ADMIN + address, SIGNED_IN)).leadsTo).toBe(ADMIN + right);
  });

  it("renews an old session on the way to the page", async () => {
    vi.mocked(refreshTokens).mockResolvedValue({ access_token: "new", refresh_token: "newer", token_type: "bearer", expires_in: 900 });
    expect(await ask(`${ADMIN}/skills`, "pf_refresh=refresh")).toMatchObject({
      opens: "/admin/skills",
      cookies: ["pf_access=new", "pf_refresh=newer"],
    });
  });

  it("ends a session the API refuses, and keeps it while the API is down", async () => {
    vi.mocked(refreshTokens).mockRejectedValueOnce(new ApiError(401, { code: "invalid_token", message: "No" }));
    expect(await ask(`${ADMIN}/skills`, "pf_refresh=refresh")).toMatchObject({
      leadsTo: `${ADMIN}/login?next=%2Fskills`,
      cookies: ["pf_access=", "pf_refresh="],
    });
    vi.mocked(refreshTokens).mockRejectedValueOnce(new Error("no connection"));
    expect(await ask(`${ADMIN}/skills`, "pf_refresh=refresh")).toMatchObject({ opens: "/admin/skills", cookies: [] });
  });
});

// After a Server Action's redirect Next.js asks itself for the page, on whatever host the server
// thinks it has: only x-forwarded-host still names the visitor's.
it("opens the admin's page when Next.js follows a redirect itself", async () => {
  const headers = { host: "localhost:3000", "x-forwarded-host": "admin.example.com", cookie: SIGNED_IN };
  const address = "http://localhost:3000/projects";
  expect(unstable_doesMiddlewareMatch({ config, nextConfig, url: address, headers })).toBe(true);
  const response = await proxy(new NextRequest(address, { headers }));
  expect(response.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/admin/projects");
});

describe("on the site's host", () => {
  it.each([
    [`${SITE}/admin`, `${ADMIN}/`],
    [`${SITE}/admin/login?next=%2Fskills`, `${ADMIN}/login?next=%2Fskills`],
    ["https://www.example.com/admin/projects/3", `${ADMIN}/projects/3`],
  ])("sends %s to the admin's host and ends the login there", async (address, right) => {
    expect(await ask(address, SIGNED_IN)).toMatchObject({ opens: null, leadsTo: right, cookies: ["pf_access=", "pf_refresh="] });
  });

  it("has no admin where a name can't go in front", async () => {
    expect((await ask("http://127.0.0.1:3000/admin")).status).toBe(404);
  });
});

describe("the requests that come through here", () => {
  const matches = (address: string) =>
    unstable_doesMiddlewareMatch({ config, nextConfig, url: address, headers: { host: new URL(address).host } });

  it.each(["/", "/login", "/projects/3", "/projects.rsc"])("has every page of the admin's host (%s)", (path) => {
    expect(matches(ADMIN + path)).toBe(true);
  });

  it.each(["/_next/static/x.js", "/api/health", "/favicon.ico", "/images/a.webp"])("leaves files alone (%s)", (path) => {
    expect(matches(ADMIN + path)).toBe(false);
  });

  it("has only the old admin addresses of the site's", () => {
    expect(matches(`${SITE}/admin/projects`)).toBe(true);
    expect(matches(`${SITE}/projects`)).toBe(false);
  });
});
