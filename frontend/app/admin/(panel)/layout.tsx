import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/actions";
import { siteOrigin, visitorHost } from "@/lib/auth/admin-host";
import { SITE } from "@/lib/site";
import { AdminMenu } from "./_components/admin-nav";

// Every admin page reads the session (cookies) and blocks on the server; there's no cached
// shell to show first. So they opt out of Next.js's instant-navigation validation, here and
// in each page (validation covers every page segment on its own).
export const instant = false;

/** The signed-in admin area: navigation on the side (on top on phones), the page beside it. */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="flex flex-col border-b border-line bg-ink-raised px-5 py-3 md:sticky md:top-0 md:h-svh md:w-56 md:shrink-0 md:gap-5 md:overflow-y-auto md:border-r md:border-b-0 md:px-3 md:py-5">
        <AdminMenu
          brand={
            <Suspense fallback={<SiteName href="/" />}>
              <SiteLink />
            </Suspense>
          }
          logout={
            <form action={logout}>
              <Button type="submit" variant="ghost" size="sm" className="px-3">
                Log out
              </Button>
            </form>
          }
        />
      </aside>
      <main id="main" className="min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-10">
        {children}
      </main>
    </div>
  );
}

/** The way to the public site: this host without `admin.` in front. */
async function SiteLink() {
  const request = await headers();
  const protocol = request.get("x-forwarded-proto")?.startsWith("https") ? "https:" : "http:";
  return <SiteName href={siteOrigin(protocol, visitorHost(request) ?? "")} />;
}

function SiteName({ href }: { href: string }) {
  return (
    <Link href={href} className="font-display text-2xl md:px-3">
      {SITE.name}
      <span className="text-accent">.</span>
    </Link>
  );
}
