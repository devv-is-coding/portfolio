import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./page-head.module.css";

/** The line on top of a page: its title, and what belongs beside it. */
export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className={styles.head}>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

type Tab = { href: string; text: string; count?: number; current: boolean };

/** Kinds of things in a list, with how many there are where that is known. Links, so a tab can be shared. */
export function Tabs({ label, items }: { label: string; items: readonly Tab[] }) {
  return (
    <nav aria-label={label} className={styles.tabs}>
      {items.map((tab) => (
        <Link key={tab.text} href={tab.href} prefetch aria-current={tab.current ? "page" : undefined}>
          <b>{tab.text}</b> {tab.count !== undefined && <span>{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** The tabs' room while they load. */
export function TabsWaiting() {
  return <div className={styles.tabs} />;
}
