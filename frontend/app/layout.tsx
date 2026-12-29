import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import { SITE_OPEN_GRAPH } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import "./globals.css";

// One family for the whole site: Instrument Sans as one variable file with its width axis, so text runs at normal width and headlines at 700 narrowed to 75%
// (the `font-display` utility in globals.css) without a second font.
const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
  axes: ["wdth"],
  // Until the file is there (app/globals.css): cut like this font, so nothing moves when it comes.
  adjustFontFallback: false,
  fallback: ["Site Fallback", "Site Fallback Android"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.title, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name, url: SITE.url }],
  openGraph: SITE_OPEN_GRAPH,
  twitter: { card: "summary_large_image" },
  // Google may show a page's picture large in its results, not only as a small thumbnail.
  robots: { "max-image-preview": "large" },
};

export const viewport: Viewport = {
  themeColor: "#0e0e10",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Named, or React leaves the screen as a whole out of a page change; phones fade just that (globals.css).
    // The site's script sets its level on it before React comes (lib/motion-level.ts): its attributes may differ.
    <html suppressHydrationWarning lang="en" className={`${instrumentSans.variable} h-full antialiased`} style={{ viewTransitionName: "root" }}>
      <body className="flex min-h-full flex-col bg-ink font-sans text-paper">
        <a
          href="#main"
          className="sr-only z-50 rounded-btn bg-accent px-4 py-2 font-medium text-accent-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
