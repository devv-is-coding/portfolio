import Link from "next/link";
import styles from "./page-links.module.css";

type PageLinksProps = {
  page: number;
  pages: number;
  /** The address of a page, with the list's filters. */
  href: (page: number) => string;
};

/** "Back", "Next" and where one is; nothing for a list on one page. */
export function PageLinks({ page, pages, href }: PageLinksProps) {
  if (pages <= 1) {
    return null;
  }
  return (
    <nav aria-label="Pages of the list" className={styles.links}>
      {page > 1 && (
        <Link href={href(Math.min(page - 1, pages))} prefetch rel="prev">
          Back
        </Link>
      )}
      {page < pages && (
        <Link href={href(page + 1)} prefetch rel="next">
          Next
        </Link>
      )}
      {page <= pages && (
        <span>
          {page} of {pages}
        </span>
      )}
    </nav>
  );
}
