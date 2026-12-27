/** Site-wide text and navigation. Everything else about the owner comes from the API. */
export const SITE = {
  name: "Devin Bendaño",
  // The production address: canonical links, the sitemap and Open Graph URLs are built on it,
  // so search engines index this domain and never a preview or *.vercel.app address.
  url: "https://bendanodevinp.online",
  // The home page's title and description, also the defaults for Open Graph. Sized for search
  // results (lib/site.test.ts): a title of 50-60 characters and a description of 120-160 are
  // shown whole, and both name the role and stack people search for.
  title: "Devin Bendaño | Full-Stack Developer, FastAPI & Next.js",
  description:
    "Portfolio of Devin Bendaño, a full-stack developer in the Philippines building APIs, backend systems and web applications. Projects, writing and experience.",
  role: "Full-stack developer",
  // The sentence under the home page's headline.
  pitch: "I build web products end to end, from APIs and databases to the pages people use.",
  // For the local time beside the address.
  timeZone: "Asia/Manila",
  // What he's open to, one sentence shown as is on the home and contact pages, so the two
  // never drift apart.
  availability:
    "Open to full-stack and backend roles and to freelance projects, remote or on-site, anywhere.",
} as const;

export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/about", label: "About me" },
  { href: "/blog", label: "Writing" },
  { href: "/contact", label: "Get in touch" },
] as const;

export type NavHref = (typeof NAV_ITEMS)[number]["href"];

/** The menu item a page belongs to (`/projects/some-project` is under Projects), or null. */
export function currentNavHref(pathname: string): NavHref | null {
  // Every address starts with the home page's "/": that one has nothing below it.
  const item = NAV_ITEMS.find(({ href }) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)));
  return item?.href ?? null;
}
