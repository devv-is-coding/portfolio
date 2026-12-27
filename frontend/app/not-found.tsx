import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";
import { SiteFrame } from "@/components/site/site-frame";

export const metadata: Metadata = {
  title: "Page not found",
};

// Unknown URLs are rendered outside the (site) layout, so this page brings the site's frame
// itself. notFound() inside a site page uses app/(site)/not-found.tsx instead.
export default function NotFound() {
  return (
    <SiteFrame>
      <NotFoundMessage />
    </SiteFrame>
  );
}
