"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { ADMIN_HOME, fromAdminFolder } from "@/lib/auth/paths";
import { cn } from "@/lib/cn";
import { unreadMessageCount } from "../_lib/unread";

// How often the unread count is checked while the admin stays on one page.
const UNREAD_CHECK_MS = 60_000;

const MENU_ID = "admin-menu";
const ROW = "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors max-md:min-h-11";
const QUIET = "text-paper/80 hover:bg-paper/5 hover:text-paper";
const MESSAGES = "/messages";

type MenuItem = { href: string; label: string };

const ALWAYS_SHOWN: readonly MenuItem[] = [
  { href: ADMIN_HOME, label: "Dashboard" },
  { href: MESSAGES, label: "Messages" },
];

const GROUPS: readonly { label: string; items: readonly MenuItem[] }[] = [
  {
    label: "Portfolio",
    items: [
      { href: "/profile", label: "Profile" },
      { href: "/projects", label: "Projects" },
      { href: "/skills", label: "Skills" },
      { href: "/experience", label: "Experience" },
      { href: "/education", label: "Education" },
      { href: "/certifications", label: "Certifications" },
    ],
  },
  {
    label: "Blog",
    items: [
      { href: "/blog/posts", label: "Posts" },
      { href: "/blog/categories", label: "Categories" },
      { href: "/blog/tags", label: "Tags" },
    ],
  },
  {
    label: "Site",
    items: [
      { href: "/media", label: "Media" },
      { href: "/settings", label: "Settings" },
      { href: "/password", label: "Password" },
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
  logout: ReactNode;
};

/** The admin's menu: beside the page, or on phones a bar on top that opens it. */
export function AdminMenu({ brand, logout }: AdminMenuProps) {
  // While the server renders, this is the page's place in app/, not the address (proxy.ts).
  const pathname = fromAdminFolder(usePathname());
  const unread = useUnreadCount(pathname);
  // Open for the page it was opened on: choosing another one closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  // The page's own group is open, until another one is chosen on this page.
  const [chosen, setChosen] = useState<{ on: string; group: string | null } | null>(null);
  const ownGroup = GROUPS.find(({ items }) => items.some(({ href }) => isCurrent(href, pathname)))?.label ?? null;
  const openGroup = chosen?.on === pathname ? chosen.group : ownGroup;

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        {brand}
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
      </div>
      <div id={MENU_ID} className={cn("flex-1 flex-col justify-between gap-4 max-md:pt-4 md:flex", open ? "flex" : "hidden")}>
        <nav aria-label="Admin" className="flex flex-col gap-1">
          <ul>
            {ALWAYS_SHOWN.map((item) => (
              <li key={item.href}>
                <MenuLink {...item} pathname={pathname} unread={item.href === MESSAGES ? unread : 0} />
              </li>
            ))}
          </ul>
          {GROUPS.map(({ label, items }) => {
            const isOpen = label === openGroup;
            const id = `${MENU_ID}-${label.toLowerCase()}`;
            return (
              <div key={label}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={id}
                  onClick={() => setChosen({ on: pathname, group: isOpen ? null : label })}
                  className={cn(ROW, "w-full cursor-pointer", label === ownGroup ? "font-semibold text-paper" : QUIET)}
                >
                  {label}
                  <Chevron isOpen={isOpen} />
                </button>
                <ul id={id} hidden={!isOpen} className="ml-5 border-l border-line py-1 pl-2">
                  {items.map((item) => (
                    <li key={item.href}>
                      <MenuLink {...item} pathname={pathname} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        {logout}
      </div>
    </>
  );
}

type MenuLinkProps = MenuItem & { pathname: string; unread?: number };

/** The section the page belongs to is marked for sight and for screen readers. */
function MenuLink({ href, label, pathname, unread = 0 }: MenuLinkProps) {
  const current = isCurrent(href, pathname);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      title={unread > 0 ? `${unread} unread` : undefined}
      className={cn(ROW, current ? "bg-accent font-semibold text-accent-ink" : QUIET)}
    >
      {label}
      {unread > 0 && <UnreadDot count={unread} />}
    </Link>
  );
}

function Chevron({ isOpen }: { isOpen: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("ml-auto size-4 shrink-0 transition-transform", isOpen && "rotate-180")}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function UnreadDot({ count }: { count: number }) {
  return (
    <>
      <span aria-hidden="true" className="size-2 rounded-full bg-signal ring-2 ring-ink-raised" />
      <span className="sr-only">({count} unread)</span>
    </>
  );
}
