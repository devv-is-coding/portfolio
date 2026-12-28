import { type NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { adminOrigin, isAdminHost, visitorHost } from "@/lib/auth/admin-host";
import { ACCESS_COOKIE, REFRESH_COOKIE, sessionCookies } from "@/lib/auth/cookies";
import { ADMIN_HOME, fromAdminFolder, isInAdminFolder, LOGIN_PATH, toAdminFolder } from "@/lib/auth/paths";
import { refreshTokens } from "@/lib/auth/refresh";
import { needsRefresh } from "@/lib/auth/tokens";

/**
 * The admin's host (`admin.example.com`): `/projects` there opens the page in app/admin/projects.
 * On the site's host `/admin` only leads to it.
 *
 * It guards those pages too: without a session the visitor goes to the login page, and an access
 * token that is about to expire is refreshed here, the one place that can set cookies before the
 * page renders. This is the first line only: every admin read and Server Action checks the
 * session again (lib/auth/session.ts).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search, protocol, origin } = request.nextUrl;
  const host = visitorHost(request.headers);
  if (!isAdminHost(host)) {
    return isInAdminFolder(pathname) ? toAdminHost(adminOrigin(protocol, host), pathname, search) : NextResponse.next();
  }
  if (isInAdminFolder(pathname)) {
    // One string, not new URL(path, base): a path such as `//evil.example` would replace the host.
    return NextResponse.redirect(origin + fromAdminFolder(pathname) + search);
  }
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (pathname === LOGIN_PATH) {
    return refreshToken ? NextResponse.redirect(new URL(ADMIN_HOME, request.url)) : openPage(request);
  }
  // Forgot password, and the page its emailed link opens: for whoever can't sign in.
  if (pathname.startsWith(`${LOGIN_PATH}/`)) {
    return openPage(request);
  }
  if (!needsRefresh(request.cookies.get(ACCESS_COOKIE)?.value, Date.now() / 1000)) {
    return openPage(request);
  }
  if (!refreshToken) {
    return toLogin(request);
  }

  try {
    const cookies = sessionCookies(await refreshTokens(refreshToken));
    // On the request too, so this very render already uses the new access token.
    for (const cookie of cookies) {
      request.cookies.set(cookie.name, cookie.value);
    }
    const response = openPage(request);
    for (const cookie of cookies) {
      response.cookies.set(cookie);
    }
    return response;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return toLogin(request);
    }
    // The API is down: keep the session and let the page show its error.
    return openPage(request);
  }
}

/** Shows the page behind an admin address, with the request's cookies as they are now. */
function openPage(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = toAdminFolder(url.pathname);
  return NextResponse.rewrite(url, { request });
}

/** An admin address from before the admin had its own host; a login from then ends here. */
function toAdminHost(origin: string | null, pathname: string, search: string): NextResponse {
  return origin
    ? withoutSession(NextResponse.redirect(origin + fromAdminFolder(pathname) + search))
    : new NextResponse(null, { status: 404 });
}

function toLogin(request: NextRequest): NextResponse {
  const url = new URL(LOGIN_PATH, request.url);
  const page = request.nextUrl.pathname + request.nextUrl.search;
  // The dashboard is where a login leads anyway.
  if (page !== ADMIN_HOME) {
    url.searchParams.set("next", page);
  }
  return withoutSession(NextResponse.redirect(url));
}

function withoutSession(response: NextResponse): NextResponse {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
  return response;
}

export const config = {
  // The public pages never come through here. The last two rules are for the admin's own host
  // (see visitorHost): everything there but the build's files, the status route and pictures.
  // Next.js reads them without running the code, so the pattern is written out twice.
  matcher: [
    "/admin/:path*",
    {
      source: "/((?!_next/|api/|.*\\.(?:avif|gif|ico|jpe?g|png|svg|txt|webp|xml)$).*)",
      has: [{ type: "host", value: "admin\\..+" }],
    },
    {
      source: "/((?!_next/|api/|.*\\.(?:avif|gif|ico|jpe?g|png|svg|txt|webp|xml)$).*)",
      has: [{ type: "header", key: "x-forwarded-host", value: "admin\\..+" }],
    },
  ],
};
