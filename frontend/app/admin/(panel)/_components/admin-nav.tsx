"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { ADMIN_HOME, fromAdminFolder } from "@/lib/auth/paths";
import { cn } from "@/lib/cn";
import { unreadMessageCount } from "../_lib/unread";
import { MenuIcon, type MenuIconName } from "./menu-icon";
import { useNarrowMenu } from "./use-narrow-menu";

// How often the unread count is checked while the admin stays on one page.
const UNREAD_CHECK_MS = 60_000;

const MENU_ID = "admin-menu";
const ROW =
  "relative flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors max-md:min-h-11 md:group-data-narrow/menu:h-9 md:group-data-narrow/menu:justify-center md:group-data-narrow/menu:px-0";
// Folded, the words stay for screen readers.
const LABEL = "md:group-data-narrow/menu:sr-only";
const QUIET = "text-paper/80 hover:bg-paper/5 hover:text-paper";
const MESSAGES = "/messages";

type MenuItem = { href: string; label: string; icon: MenuIconName };

const ALWAYS_SHOWN: readonly MenuItem[] = [
  { href: ADMIN_HOME, label: "Dashboard", icon: "dashboard" },
  { href: MESSAGES, label: "Messages", icon: "messages" },
];

const GROUPS: readonly { label: string; icon: MenuIconName; items: readonly MenuItem[] }[] = [
  {
    label: "Portfolio",
    icon: "portfolio",
    items: [
      { href: "/profile", label: "Profile", icon: "profile" },
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/skills", label: "Skills", icon: "skills" },
      { href: "/experience", label: "Experience", icon: "experience" },
      { href: "/education", label: "Education", icon: "education" },
      { href: "/certifications", label: "Certifications", icon: "certifications" },
    ],
  },
  {
    label: "Blog",
    icon: "blog",
    items: [
      { href: "/blog/posts", label: "Posts", icon: "posts" },
      { href: "/blog/categories", label: "Categories", icon: "categories" },
      { href: "/blog/tags", label: "Tags", icon: "tags" },
    ],
  },
  {
    label: "Site",
    icon: "site",
    items: [
      { href: "/media", label: "Media", icon: "media" },
      { href: "/settings", label: "Settings", icon: "settings" },
      { href: "/password", label: "Password", icon: "password" },
    ],
  },
];

function isCurrent(href: string, pathname: string): boolean {
  return href === ADMIN_HOME ? pathname === href : pathname.startsWith(href);
}

/**
 * Unread contact messages, checked on every page change, when the tab comes back into view and
 * once a minute. The menu stays mounted between admin pages, so it asks itself.
 */
function useUnreadCount(pathname: string): number {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    const check = () => {
      if (document.visibilityState === "visible") {
        void unreadMessageCount().then((count) => {
          if (active && count !== null) {
            setUnread(count);
          }
        });
      }
    };
    check();
    const timer = window.setInterval(check, UNREAD_CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [pathname]);
  return unread;
}

type AdminMenuProps = {
  /** The site's name, a link to it. */
  brand: ReactNode;
  logout: () => Promise<void>;
};

/**
 * The admin's menu: beside the page, where it can be folded to its icons, or on phones a bar on
 * top that opens it.
 */
export function AdminMenu({ brand, logout }: AdminMenuProps) {
  // While the server renders, this is the page's place in app/, not the address (proxy.ts).
  const pathname = fromAdminFolder(usePathname());
  const unread = useUnreadCount(pathname);
  const [isNarrow, toggleNarrow] = useNarrowMenu();
  // Open for the page it was opened on: choosing another one closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  // The page's own group is open, until another one is chosen on this page.
  const [chosen, setChosen] = useState<{ on: string; group: string | null } | null>(null);
  const ownGroup = GROUPS.find(({ items }) => items.some(({ href }) => isCurrent(href, pathname)))?.label ?? null;
  const openGroup = chosen?.on === pathname ? chosen.group : ownGroup;

  return (
    <aside
      data-narrow={isNarrow || undefined}
      className="group/menu flex flex-col border-b border-line bg-ink-raised px-5 py-3 md:sticky md:top-0 md:h-svh md:w-56 md:shrink-0 md:gap-5 md:overflow-y-auto md:border-r md:border-b-0 md:px-3 md:py-5 md:data-narrow:w-16"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 md:group-data-narrow/menu:hidden">{brand}</div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={MENU_ID}
          onClick={() => setOpenedOn(open ? null : pathname)}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-btn border border-line px-5 text-sm font-semibold md:hidden"
        >
          {open ? "Close" : "Menu"}
          {!open && unread > 0 && <UnreadDot count={unread} />}
        </button>
        <button
          type="button"
          aria-pressed={isNarrow}
          aria-label="Show icons only"
          title={isNarrow ? "Show the menu" : "Show icons only"}
          onClick={toggleNarrow}
          className={cn(ROW, QUIET, "cursor-pointer max-md:hidden md:group-data-narrow/menu:w-full")}
        >
          <MenuIcon name="sidebar" />
        </button>
      </div>
      <div id={MENU_ID} className={cn("flex-1 flex-col justify-between gap-4 max-md:pt-4 md:flex", open ? "flex" : "hidden")}>
        <nav aria-label="Admin" className="flex flex-col gap-1">
          <ul>
            {ALWAYS_SHOWN.map((item) => (
              <li key={item.href}>
                <MenuLink {...item} pathname={pathname} isNarrow={isNarrow} unread={item.href === MESSAGES ? unread : 0} />
              </li>
            ))}
          </ul>
          {GROUPS.map(({ label, icon, items }) => {
            const isOpen = label === openGroup;
            const id = `${MENU_ID}-${label.toLowerCase()}`;
            return (
              <div key={label}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={id}
                  title={isNarrow ? label : undefined}
                  onClick={() => setChosen({ on: pathname, group: isOpen ? null : label })}
                  className={cn(ROW, "w-full cursor-pointer", label === ownGroup ? "font-semibold text-paper" : QUIET)}
                >
                  <MenuIcon name={icon} />
                  <span className={LABEL}>{label}</span>
                  <MenuIcon
                    name="chevron"
                    className={cn("ml-auto size-4 transition-transform md:group-data-narrow/menu:hidden", isOpen && "rotate-180")}
                  />
                </button>
                <ul
                  id={id}
                  hidden={!isOpen}
                  className="ml-5 border-l border-line py-1 pl-2 md:group-data-narrow/menu:ml-0 md:group-data-narrow/menu:rounded-lg md:group-data-narrow/menu:border-0 md:group-data-narrow/menu:bg-paper/5 md:group-data-narrow/menu:p-0"
                >
                  {items.map((item) => (
                    <li key={item.href}>
                      <MenuLink {...item} pathname={pathname} isNarrow={isNarrow} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <form action={logout}>
          <button type="submit" title={isNarrow ? "Log out" : undefined} className={cn(ROW, QUIET, "w-full cursor-pointer")}>
            <MenuIcon name="logout" />
            <span className={LABEL}>Log out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}

type MenuLinkProps = MenuItem & { pathname: string; isNarrow: boolean; unread?: number };

/** The section the page belongs to is marked for sight and for screen readers. */
function MenuLink({ href, label, icon, pathname, isNarrow, unread = 0 }: MenuLinkProps) {
  const current = isCurrent(href, pathname);
  const hint = [isNarrow && label, unread > 0 && `${unread} unread`].filter(Boolean).join(", ");
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      title={hint || undefined}
      className={cn(ROW, current ? "bg-accent font-semibold text-accent-ink" : QUIET)}
    >
      <MenuIcon name={icon} />
      <span className={LABEL}>{label}</span>
      {unread > 0 && <UnreadDot count={unread} />}
    </Link>
  );
}

function UnreadDot({ count }: { count: number }) {
  return (
    <>
      <span aria-hidden="true" className="size-2 rounded-full bg-signal ring-2 ring-ink-raised md:group-data-narrow/menu:absolute md:group-data-narrow/menu:top-1 md:group-data-narrow/menu:right-1" />
      <span className="sr-only">({count} unread)</span>
    </>
  );
}
