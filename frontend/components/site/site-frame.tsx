import type { ReactNode } from "react";
import { EscapeKey } from "./escape-key";
import { SiteBar } from "./site-bar";
import styles from "./site-frame.module.css";
import { WakeUp } from "./wake-up";

/** What every public page stands in: the measures the layouts use, the bar, and the page itself. */
export function SiteFrame({ children }: { children: ReactNode }) {
  return (
    <div data-site className={styles.frame}>
      <SiteBar />
      {/* The skip link's target: focusable, so the next Tab goes on from here. */}
      <main id="main" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <EscapeKey />
      <WakeUp />
    </div>
  );
}
