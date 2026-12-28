// The admin has a host of its own: the site's name with `admin.` in front, also on a
// developer's computer (admin.localhost:3000). Its cookies never reach the public site.
const PREFIX = "admin.";

/**
 * The host the visitor asked for. After a Server Action's redirect Next.js asks itself for the
 * next page, on the host the server thinks it has; x-forwarded-host keeps the visitor's.
 */
export function visitorHost(headers: Pick<Headers, "get">): string | null {
  return headers.get("x-forwarded-host") ?? headers.get("host");
}

export function isAdminHost(host: string | null): boolean {
  return host !== null && host.startsWith(PREFIX);
}

/**
 * The admin's address for a request to the site: `https://admin.example.com`, also from
 * `www.example.com`. Null when a name can't go in front, as with an IP address.
 */
export function adminOrigin(protocol: string, host: string | null): string | null {
  return host ? (URL.parse(`${protocol}//${PREFIX}${host.replace(/^www\./, "")}`)?.origin ?? null) : null;
}

/** The site's address for a request to the admin. */
export function siteOrigin(protocol: string, host: string): string {
  return `${protocol}//${host.slice(isAdminHost(host) ? PREFIX.length : 0)}`;
}
