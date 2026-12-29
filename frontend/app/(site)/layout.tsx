import { SiteFrame } from "@/components/site/site-frame";
import { LEVEL_SCRIPT } from "@/lib/motion-level";
import { Plerdy } from "./_components/plerdy";

// Vercel sets VERCEL=1 for its builds and deployments; elsewhere (local, Docker, CI) the
// /_vercel/ scripts don't exist.
const ON_VERCEL = process.env.VERCEL === "1";

/** The public site: how much it moves on this device, its frame, Vercel's counters and Plerdy. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: LEVEL_SCRIPT }} />
      <SiteFrame>{children}</SiteFrame>
      {/* Vercel Web Analytics (visitors, page views) and Speed Insights (real visitors' Core
          Web Vitals), as Vercel's plain script tags: the React components added 3.4 KB to
          every page and broke the JavaScript budget. They track navigations themselves, load
          async from the site's own /_vercel/ paths (allowed by the CSP), and sit here rather
          than in the root layout, so the admin's own visits aren't counted. */}
      {ON_VERCEL && (
        <>
          <script async src="/_vercel/insights/script.js" />
          <script async src="/_vercel/speed-insights/script.js" />
          <Plerdy />
        </>
      )}
    </>
  );
}
