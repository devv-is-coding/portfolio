import { type ReactNode, ViewTransition } from "react";

type PageFrameProps = { className?: string; children: ReactNode };

/**
 * The outermost part of every page. It leaves and enters with the page, which the browser
 * animates by itself (`page` in globals.css); boxes both pages share grow into each other
 * (shared-box.tsx).
 */
export function PageFrame({ className, children }: PageFrameProps) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div data-page className={className}>{children}</div>
    </ViewTransition>
  );
}
