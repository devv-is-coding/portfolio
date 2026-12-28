"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ADMIN_HOME, fromAdminFolder } from "@/lib/auth/paths";
import { cn } from "@/lib/cn";
import { unreadMessageCount } from "../_lib/unread";

// How often the unread count is checked while the admin stays on one page.
const UNREAD_CHECK_MS = 60_000;

const ITEMS = [
  { href: ADMIN_HOME, label: "Dashboard" },
  { href: "/messages", label: "Messages" },
  { href: "/profile", label: "Profile" },
  { href: "/projects", label: "Projects" },
  { href: "/skills", label: "Skills" },
  { href: "/experience", label: "Experience" },
  { href: "/education", label: "Education" },
  { href: "/certifications", label: "Certifications" },
  { href: "/blog/posts", label: "Blog posts" },
  { href: "/blog/categories", label: "Blog categories" },
  { href: "/blog/tags", label: "Blog tags" },
  { href: "/media", label: "Media" },
  { href: "/settings", label: "Settings" },
] as const;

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

/** The admin sections; the current one is marked for sight and for screen readers. */
export function AdminNav() {
  // While the server renders, this is the page's place in app/, not the address (proxy.ts).
  const pathname = fromAdminFolder(usePathname());
  const unread = useUnreadCount(pathname);

  return (
    <nav aria-label="Admin">
      <ul className="flex gap-1 overflow-x-auto md:flex-col">
        {ITEMS.map((item) => {
          const current = item.href === ADMIN_HOME ? pathname === item.href : pathname.startsWith(item.href);
          const dot = item.href === "/messages" && unread > 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                title={dot ? `${unread} unread` : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors",
                  current ? "bg-accent text-accent-ink" : "text-muted hover:bg-paper/5 hover:text-paper",
                )}
              >
                {item.label}
                {dot && (
                  <>
                    <span aria-hidden="true" className="size-2 rounded-full bg-signal ring-2 ring-ink-raised" />
                    <span className="sr-only">({unread} unread)</span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
