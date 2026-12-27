import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import styles from "./tile.module.css";

type TileProps = ComponentProps<"section"> & {
  as?: "section" | "article" | "div";
  tone?: "dark" | "paper" | "gold" | "light";
};

/** A box of the site: rounded, on one of its four grounds. */
export function Tile({ as = "section", tone = "dark", className, ...props }: TileProps) {
  // All three take the same attributes; the type of one stands for them.
  const Element = as as "section";
  return <Element className={cn(styles.tile, styles[tone], className)} {...props} />;
}

/** The link in a box's title that makes the whole box lead there. Other links in the box lie above it. */
export function CoverLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link prefetch className={cn(styles.cover, className)} {...props} />;
}
