"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { NavLinks } from "@/components/nav-links";
import { cn } from "@/lib/cn";
import { SITE } from "@/lib/site";
import styles from "./site-bar.module.css";

/**
 * The bar on top of the pages: the name and the menu. On the home page of a computer or tablet
 * the board's boxes are the menu, so the bar steps aside there (`data-home`). The address is
 * known only at request time on pages with a dynamic segment, so it is read inside a boundary.
 */
export function SiteBar() {
  return (
    <Suspense fallback={<Bar isHome={false} />}>
      <CurrentBar />
    </Suspense>
  );
}

function CurrentBar() {
  return <Bar isHome={usePathname() === "/"} />;
}

function Bar({ isHome }: { isHome: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const close = () => setIsOpen(false);
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        // Taken: the page behind the menu doesn't go one step up as well (escape-key.tsx).
        event.preventDefault();
        close();
        button.current?.focus();
      }
    }
    // First in line, before the page's own keys. Back and leaving the site close it too, or it
    // would still be open when the visitor returns.
    document.addEventListener("keydown", closeOnEscape, { capture: true });
    window.addEventListener("popstate", close);
    window.addEventListener("pagehide", close);
    return () => {
      document.removeEventListener("keydown", closeOnEscape, { capture: true });
      window.removeEventListener("popstate", close);
      window.removeEventListener("pagehide", close);
    };
  }, [isOpen]);

  return (
    <header className={cn(styles.bar, isOpen && styles.open)} data-home={isHome || undefined}>
      <Link href="/" prefetch className={styles.name} onClick={() => setIsOpen(false)}>
        {SITE.name}
      </Link>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? "Close" : "Menu"}
      </button>
      <nav id={menuId} aria-label="Pages" className={styles.menu}>
        <NavLinks onNavigate={() => setIsOpen(false)} />
      </nav>
    </header>
  );
}
