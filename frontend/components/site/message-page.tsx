import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { LevelUp } from "./level-up";
import styles from "./message-page.module.css";
import page from "./page.module.css";
import { PageFrame } from "./page-frame";
import { Tile } from "./tile";

type MessagePageProps = { title: string; children: ReactNode; actions: ReactNode };

/** A page that only has something to say: what happened, and the ways on. */
export function MessagePage({ title, children, actions }: MessagePageProps) {
  return (
    <PageFrame className={page.page}>
      <LevelUp to="/" />
      <Tile as="div" tone="gold" className={cn(page.box, styles.message)}>
        <h1>{title}</h1>
        <div>
          <div className={styles.text}>{children}</div>
          <div className={styles.actions}>{actions}</div>
        </div>
      </Tile>
    </PageFrame>
  );
}
