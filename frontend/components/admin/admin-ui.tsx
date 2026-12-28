import Link from "next/link";
import type { ReactNode } from "react";
import { MediaImage } from "@/components/media-image";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";

type PageHeaderProps = {
  title: string;
  /** A short line under the title. */
  note?: ReactNode;
  /** e.g. a "New skill" button or a delete button. */
  action?: ReactNode;
  back?: { href: string; label: string };
};

export function PageHeader({ title, note, action, back }: PageHeaderProps) {
  return (
    <header className="mb-6 flex flex-col gap-2">
      {back && (
        <Link href={back.href} className="w-fit text-label font-medium text-muted hover:text-accent">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="font-display text-5xl leading-none tracking-tight break-words">{title}</h1>
          {note && <p className="text-sm break-words text-muted">{note}</p>}
        </div>
        {action && <div className="flex flex-wrap items-start gap-3">{action}</div>}
      </div>
    </header>
  );
}

/** A part of a page under its main form or list. */
export function AdminSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="mt-10 flex flex-col gap-5 border-t border-line pt-8" aria-labelledby={id}>
      <h2 id={id} className="font-display text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

type Thumbnail = { url: string; width?: number | null; height?: number | null };

export type Column<T> = {
  label: string;
  value: (item: T) => ReactNode;
  /** Left out on phones, where only the columns that matter most fit. */
  minor?: boolean;
  /** Never broken into two lines: dates. */
  nowrap?: boolean;
};

type DataTableProps<T extends { id: number }> = {
  items: readonly T[];
  columns: readonly Column<T>[];
  /** Each row leads to the item's edit page (its first cell holds the link). */
  href: (item: T) => string;
  /** A small picture before the first cell; null leaves its place empty. */
  thumbnail?: (item: T) => Thumbnail | null | undefined;
  empty: string;
};

/** A list of items; the whole row is the link to each item. */
export function DataTable<T extends { id: number }>({ items, columns, href, thumbnail, empty }: DataTableProps<T>) {
  if (items.length === 0) {
    return <EmptyState title={empty} />;
  }
  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full text-left text-sm">
        <thead className="bg-ink-raised text-label text-muted">
          <tr>
            {columns.map((column) => (
              <th key={column.label} scope="col" className={cn("px-4 py-2.5 font-medium", column.minor && "max-md:hidden")}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="relative border-t border-line transition-colors hover:bg-ink-raised">
              {columns.map((column, index) => (
                <td
                  key={column.label}
                  className={cn(
                    "px-4 py-2.5",
                    index > 0 && "text-muted",
                    column.minor && "max-md:hidden",
                    column.nowrap && "whitespace-nowrap",
                  )}
                >
                  {index === 0 ? (
                    // The link's own area is stretched over the row.
                    <Link href={href(item)} className="flex items-center gap-4 font-semibold after:absolute after:inset-0">
                      {thumbnail && <RowThumbnail image={thumbnail(item)} />}
                      {column.value(item)}
                    </Link>
                  ) : (
                    column.value(item)
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RowThumbnail({ image }: { image: Thumbnail | null | undefined }) {
  const shape = "h-10 w-16 shrink-0 rounded-md";
  return image ? (
    <MediaImage
      src={image.url}
      alt=""
      width={image.width ?? null}
      height={image.height ?? null}
      sizes="64px"
      loading="lazy"
      className={cn(shape, "bg-ink-raised object-cover object-top")}
    />
  ) : (
    <span aria-hidden="true" className={cn(shape, "border border-dashed border-line")} />
  );
}
