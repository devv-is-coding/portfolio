import { Suspense } from "react";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { SharedBox } from "@/components/site/shared-box";
import { CoverLink, Tile } from "@/components/site/tile";
import { cn } from "@/lib/cn";
import { getProfile, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { SITE } from "@/lib/site";
import { platformName } from "@/lib/social";
import styles from "./board.module.css";

/** What the owner is open to, and every way to reach them. */
export function ContactBox() {
  return (
    <SharedBox name="contact">
      <Tile tone="gold" data-settle className={cn(styles.box, styles.call)}>
        <p>{SITE.availability}</p>
        <div>
          <h2 className={styles.huge}>
            {/* The menu fetches this page early where there is room for it; a phone gets it on the tap. */}
            <CoverLink href="/contact" prefetch={false}>
              Get in touch
            </CoverLink>
          </h2>
          <SectionErrorBoundary fallback={null}>
            <Suspense>
              <DirectLinks />
            </Suspense>
          </SectionErrorBoundary>
        </div>
      </Tile>
    </SharedBox>
  );
}

async function DirectLinks() {
  await readAtRequestTimeWithoutApi();
  const profile = await getProfile();
  if (!profile || (!profile.email && profile.social_links.length === 0)) {
    return null;
  }
  return (
    <ul className={styles.links}>
      {profile.email && (
        <li>
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
        </li>
      )}
      {profile.social_links.map((link) => (
        <li key={link.id}>
          <a href={link.url} target="_blank" rel="noopener noreferrer me">
            {platformName(link.platform)}
            <span className="sr-only"> (opens a new tab)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
