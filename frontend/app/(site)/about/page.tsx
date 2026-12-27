import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { ScrollHere } from "@/components/scroll-here";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import pageStyles from "@/components/site/page.module.css";
import { Tile } from "@/components/site/tile";
import {
  getCertifications,
  getEducation,
  getExperiences,
  getProfile,
  getProjectIndex,
  getSkills,
  readAtRequestTimeWithoutApi,
} from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { slugsWithProjects } from "@/lib/skills";
import { aboutStructuredData } from "@/lib/structured-data";
import styles from "./_components/about.module.css";
import { AllSkills } from "./_components/all-skills";
import { Path } from "./_components/path";
import { Person } from "./_components/person";

export const metadata = pageMetadata({
  path: "/about",
  title: "Full-Stack Developer in the Philippines",
  description: `About ${SITE.name}, a full-stack developer in the Philippines: work experience, education and skills, with a résumé to download.`,
});

/** Who this is, the way so far, and every skill. */
export default function AboutPage() {
  return (
    <PageFrame className={cn(pageStyles.page, styles.about)}>
      <LevelUp to="/" />
      <Suspense fallback={<AboutWaiting />}>
        <About />
      </Suspense>
    </PageFrame>
  );
}

async function About() {
  await readAtRequestTimeWithoutApi();
  const [profile, experiences, education, certifications, skills, projects] = await Promise.all([
    getProfile(),
    getExperiences(),
    getEducation(),
    getCertifications(),
    getSkills(),
    getProjectIndex(),
  ]);
  return (
    <>
      {profile && <JsonLd nodes={aboutStructuredData({ profile, experiences, education, skills })} />}
      <Person profile={profile} />
      {experiences.length + education.length + certifications.length > 0 && (
        <Path experiences={experiences} education={education} certifications={certifications} />
      )}
      {skills.length > 0 && (
        <>
          <AllSkills skills={skills} withProjects={slugsWithProjects(projects)} />
          <ScrollHere id="skills" />
        </>
      )}
    </>
  );
}

/** The page's boxes, empty. */
function AboutWaiting() {
  return (
    <>
      <Tile tone="light" className={styles.person} />
      <Tile className={styles.path} />
      <Tile className={styles.skills} />
    </>
  );
}
