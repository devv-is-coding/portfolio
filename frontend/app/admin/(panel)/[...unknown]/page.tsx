import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Page not found" };

/** Any other address on the admin's host: without this it would get the public site's page. */
export default function UnknownPage() {
  notFound();
}
