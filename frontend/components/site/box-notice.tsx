"use client";

import { OutageMessage } from "@/components/outage-message";
import { SiteButton } from "./site-button";
import styles from "./box-notice.module.css";

/** Inside a box whose content failed to load: why, and a way to try again. The rest of the page stands. */
export function BoxNotice({ what }: { what: string }) {
  return (
    <div className={styles.notice}>
      <OutageMessage fallback={`${what} couldn't load right now.`} />
      <SiteButton tone="line" onClick={() => window.location.reload()}>
        Try again
      </SiteButton>
    </div>
  );
}
