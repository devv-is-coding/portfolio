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
const MESSAGES = "/messages";

const GROUPS = [
  {
    items: [
      { href: ADMIN_HOME, label: "Dashboard" },
      { href: MESSAGES, label: "Messages" },
    ],
  },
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
] as const satisfies readonly { label?: string; items: readonly { href: string; label: string }[] }[];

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
        <nav aria-label="Admin" className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-1">
          {GROUPS.map((group) => {
            const label = "label" in group ? group.label : null;
            const labelId = label ? `${MENU_ID}-${label.toLowerCase()}` : undefined;
            return (
              <div key={label ?? "start"} className="flex flex-col">
                {label && (
                  <p id={labelId} className="px-3 pb-1 text-xs font-medium text-muted">
                    {label}
                  </p>
                )}
                <ul aria-labelledby={labelId}>
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <MenuLink {...item} pathname={pathname} unread={item.href === MESSAGES ? unread : 0} />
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

type MenuLinkProps = { href: string; label: string; pathname: string; unread: number };

/** The section the page belongs to is marked for sight and for screen readers. */
function MenuLink({ href, label, pathname, unread }: MenuLinkProps) {
  const current = href === ADMIN_HOME ? pathname === href : pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      title={unread > 0 ? `${unread} unread` : undefined}
      className={cn(
        "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors max-md:min-h-11",
        current ? "bg-accent font-semibold text-accent-ink" : "text-paper/80 hover:bg-paper/5 hover:text-paper",
      )}
    >
      {label}
      {unread > 0 && <UnreadDot count={unread} />}
    </Link>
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
