import Link from "next/link";
import type { ReactNode } from "react";

type FolderCardProps = {
  href: string;
  name: string;
  /** What is inside: "2 folders · 5 pictures". */
  details: string;
  /** The picture part: the folder's cover, or a preview of what the gallery holds. */
  children: ReactNode;
};

/** A gallery folder: a tab on top like a paper folder, its picture, name and contents; the whole card links. */
export function FolderCard({ href, name, details, children }: FolderCardProps) {
  return (
    <article className="group relative flex flex-col">
      <span
        aria-hidden="true"
        className="h-4 w-2/5 max-w-40 rounded-t-panel bg-ink-raised transition-colors group-hover:bg-accent"
      />
      <div className="flex flex-1 flex-col gap-4 rounded-card rounded-tl-none bg-ink-raised p-3 pb-5">
        <div className="overflow-hidden rounded-panel">{children}</div>
        <div className="flex items-end justify-between gap-4 px-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="font-display text-[clamp(1.375rem,1.9vw,1.75rem)] leading-none tracking-[-0.02em] wrap-anywhere transition-colors group-hover:text-accent">
              <Link href={href} className="after:absolute after:inset-0 after:rounded-card">
                {name}
              </Link>
            </h2>
            <p className="text-sm font-semibold text-muted">{details}</p>
          </div>
          <span aria-hidden="true" className="font-semibold transition-transform duration-300 ease-(--ease-ui) group-hover:translate-x-1">
            →
          </span>
        </div>
      </div>
    </article>
  );
}
