"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { currentNavHref, NAV_ITEMS, type NavHref } from "@/lib/site";

type NavLinksProps = { onNavigate?: () => void };

/**
 * The menu's links, the current page marked for sight and for screen readers (`aria-current`).
 * The URL is known only at request time on pages with a dynamic segment (a project, a post),
 * so it is read inside a boundary whose fallback is the same list unmarked: the rest of the
 * page still prerenders and nothing moves when the mark appears.
 */
export function NavLinks({ onNavigate }: NavLinksProps) {
  return (
    <Suspense fallback={<NavList current={null} onNavigate={onNavigate} />}>
      <CurrentNavList onNavigate={onNavigate} />
    </Suspense>
  );
}

function CurrentNavList({ onNavigate }: NavLinksProps) {
  return <NavList current={currentNavHref(usePathname())} onNavigate={onNavigate} />;
}

function NavList({ current, onNavigate }: NavLinksProps & { current: NavHref | null }) {
  return (
    <ul>
      {NAV_ITEMS.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} prefetch onClick={onNavigate} aria-current={href === current ? "page" : undefined}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
