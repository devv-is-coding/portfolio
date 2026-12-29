import { Suspense } from "react";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { EagerImage } from "@/components/site/pictures";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import { getProfile, getProjects, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { PORTRAIT } from "@/lib/portrait";
import { SITE } from "@/lib/site";
import styles from "./board.module.css";

const PORTRAIT_SIZES = "(max-width: 640px) 97vw, (orientation: portrait) 65vw, 32vw";

/**
 * Who this is, in one look: name, role, headline, one sentence, the portrait and the first
 * two buttons. It needs no data, so it stands even when the API is down.
 */
export function LightBlock() {
  return (
    <Tile tone="light" className={styles.hero}>
      <p className={styles.who}>
        <b>{SITE.name}</b>
        {SITE.role}
      </p>
      {/* Every word stays whole. Where the block is narrow each gets a line of its own. */}
      <h1 data-depth={-3}>
        <span className={styles.line}>
          <span className={styles.word}>Building</span> <span className={styles.word}>systems,</span>
        </span>{" "}
        <span className={styles.line}>
          <span className={styles.word}>creating</span> <span className={styles.word}>solutions.</span>
        </span>
      </h1>
      <div className={styles.foot}>
        <p className={styles.pitch}>{SITE.pitch}</p>
        <div className={styles.buttons}>
          <SectionErrorBoundary fallback={<SeeProjects count={null} />}>
            <Suspense fallback={<SeeProjects count={null} />}>
              <CountedProjects />
            </Suspense>
          </SectionErrorBoundary>
          <SectionErrorBoundary fallback={null}>
            <Suspense>
              <Resume />
            </Suspense>
          </SectionErrorBoundary>
        </div>
      </div>
      <span data-clips className={styles.portrait}>
        {/* The largest paint: loaded at once. Not preloaded: the hint would travel with every link
            to the home page and every page would download it. */}
        <EagerImage {...PORTRAIT} data-depth={8} sizes={PORTRAIT_SIZES} fetchPriority="high" />
      </span>
    </Tile>
  );
}

/** `count` is null while it isn't known. */
function SeeProjects({ count }: { count: number | null }) {
  if (count === 0) {
    return (
      <SiteButton href="/contact" prefetch={false}>
        Get in touch
      </SiteButton>
    );
  }
  return <SiteButton href="/projects">{count && count > 1 ? `See all ${count} projects` : "See the projects"}</SiteButton>;
}

async function CountedProjects() {
  await readAtRequestTimeWithoutApi();
  const { total } = await getProjects({ size: 100 });
  return <SeeProjects count={total} />;
}

async function Resume() {
  await readAtRequestTimeWithoutApi();
  const profile = await getProfile();
  return (
    profile?.resume && (
      <SiteButton href={profile.resume.url} external tone="line">
        Résumé
      </SiteButton>
    )
  );
}
