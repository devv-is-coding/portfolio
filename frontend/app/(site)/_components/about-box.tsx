import { Suspense } from "react";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { BoxNotice } from "@/components/site/box-notice";
import { LocalTime } from "@/components/site/local-time";
import { SharedBox } from "@/components/site/shared-box";
import { CoverLink, Tile } from "@/components/site/tile";
import { cn } from "@/lib/cn";
import { getEducation, getExperiences, getProfile, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { pathEntries } from "@/lib/path";
import { SITE } from "@/lib/site";
import styles from "./board.module.css";

const ENTRIES = 3;
// Letters that fit on one line of the narrowest box, and lines that fit into the lowest one.
const LINE = { title: 24, place: 26 };
const LINES = 8;

/** The last jobs and schools, newest first, and where and when it is right now. */
export function AboutBox() {
  return (
    <SharedBox name="about">
      <Tile data-settle className={cn(styles.box, styles.path)}>
        <div className={styles.top}>
          <h2>
            <CoverLink href="/about">About me</CoverLink>
          </h2>
          <SectionErrorBoundary fallback={null}>
            <Suspense>
              <HereAndNow />
            </Suspense>
          </SectionErrorBoundary>
        </div>
        <SectionErrorBoundary fallback={<BoxNotice what="This part" />}>
          <Suspense>
            <Path />
          </Suspense>
        </SectionErrorBoundary>
      </Tile>
    </SharedBox>
  );
}

async function HereAndNow() {
  await readAtRequestTimeWithoutApi();
  const town = (await getProfile())?.location?.split(",")[0];
  if (!town) {
    return null;
  }
  // The time drops to a second line, out of sight, where both don't fit.
  return (
    <p data-clips className={styles.now}>
      <span>{town}</span>
      <span className={styles.time}>
        <LocalTime />
      </span>
    </p>
  );
}

async function Path() {
  await readAtRequestTimeWithoutApi();
  const [experiences, education] = await Promise.all([getExperiences(), getEducation()]);
  const entries = pathEntries(experiences, education).slice(0, ENTRIES);
  if (entries.length === 0) {
    return <Introduction />;
  }
  const lines = entries.reduce((sum, { title, place }) => sum + (title.length > LINE.title ? 2 : 1) + (place && place.length > LINE.place ? 2 : 1), 0);
  return (
    <ol className={styles.entries} data-texts={lines > LINES ? "long" : "short"}>
      {entries.map((entry) => (
        <li key={entry.id}>
          <b className={styles.year}>{entry.year}</b>
          <div>
            <b className={styles.title}>{entry.title}</b>
            {entry.place && (
              <span className={styles.place}>
                {entry.place}
                {entry.town && <span className={styles.town}>, {entry.town}</span>}
              </span>
            )}
            {entry.period && <span className={styles.when}>{entry.period}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Without jobs and schools: the headline and how the biography starts. */
async function Introduction() {
  const profile = await getProfile();
  return (
    <div className={styles.introduction}>
      <b className={styles.title}>{profile?.headline ?? SITE.role}</b>
      {profile?.biography && <p>{profile.biography}</p>}
    </div>
  );
}
