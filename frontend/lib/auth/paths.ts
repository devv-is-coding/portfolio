// Addresses on the admin's own host (lib/auth/admin-host.ts). No page is at `/admin/...` there.
export const ADMIN_HOME = "/";
export const LOGIN_PATH = "/login";
export const FORGOT_PATH = `${LOGIN_PATH}/forgot`;

// The folder in app/ that holds the admin's pages: proxy.ts opens `/projects` from it.
const FOLDER = "/admin";

/** `/admin` and everything below it, not `/administrator`. */
export function isInAdminFolder(pathname: string): boolean {
  return pathname === FOLDER || pathname.startsWith(`${FOLDER}/`);
}

/** The page in app/ behind an admin address: `/projects` is `/admin/projects`. */
export function toAdminFolder(pathname: string): string {
  return pathname === ADMIN_HOME ? FOLDER : FOLDER + pathname;
}

/** The address without the folder: `/admin/projects` is `/projects`. */
export function fromAdminFolder(pathname: string): string {
  return isInAdminFolder(pathname) ? pathname.slice(FOLDER.length) || ADMIN_HOME : pathname;
}

/**
 * Where to go after logging in: the admin page the visitor was sent away from, or the
 * dashboard. Only paths on this host are allowed, so the login page can't be used to send
 * someone to another site (`//evil.example`, `/\evil.example`, absolute URLs).
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || /[\\\s]|\/\//.test(next)) {
    return ADMIN_HOME;
  }
  return /^\/login(?![^/?])/.test(next) ? ADMIN_HOME : next;
}
