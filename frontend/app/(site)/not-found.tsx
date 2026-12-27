import type { Metadata } from "next";
import { NotFoundMessage } from "@/components/not-found-message";

export const metadata: Metadata = {
  title: "Page not found",
};

// notFound() inside a site page (a project or post that doesn't exist) lands here, inside the
// (site) layout, which already has the frame. Without it the root not-found page would bring a
// second one.
export default function SiteNotFound() {
  return <NotFoundMessage />;
}
