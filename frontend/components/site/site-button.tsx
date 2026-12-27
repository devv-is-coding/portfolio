import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import styles from "./site-button.module.css";

type Look = { tone?: "dark" | "cream" | "line"; className?: string; children: ReactNode };
type SiteButtonProps = Look &
  (
    | ({ href: string; external?: boolean; prefetch?: boolean } & Omit<ComponentProps<"a">, "href">)
    | ({ href?: undefined; external?: undefined } & ComponentProps<"button">)
  );

/**
 * A button of the public site: a link with `href`, else a real button. `external` opens a new
 * tab and tells screen readers so.
 */
export function SiteButton({ tone = "dark", className, children, ...props }: SiteButtonProps) {
  const look = cn(styles.button, styles[tone], className);
  if (props.href === undefined) {
    const { external: _external, href: _href, ...rest } = props;
    return (
      <button type="button" className={look} {...rest}>
        {children}
      </button>
    );
  }
  const { external, href, prefetch = true, ...rest } = props;
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={look} {...rest}>
        {children}
        <span className="sr-only"> (opens a new tab)</span>
      </a>
    );
  }
  return (
    <Link href={href} prefetch={prefetch} className={look} {...rest}>
      {children}
    </Link>
  );
}
