import { Suspense } from "react";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { BoxNotice } from "@/components/site/box-notice";
import { PageFrame } from "@/components/site/page-frame";
import { pageMetadata } from "@/lib/metadata";
import { AboutBox } from "./_components/about-box";
import styles from "./_components/board.module.css";
import { ContactBox } from "./_components/contact-box";
import { HomeStructuredData } from "./_components/home-structured-data";
import { LightBlock } from "./_components/light-block";
import { ProjectRow, ProjectRowFailed, ProjectRowWaiting } from "./_components/project-row";
import { SkillHints } from "./_components/skill-hints";
import { SkillsBox, SkillsLine } from "./_components/skills-line";
import { WritingBox, WritingTile } from "./_components/writing-box";

export const metadata = pageMetadata({ path: "/" });

/**
 * The board: everything on one screen, each box the way into its page. The rows' sizes come
 * from the window (board.module.css), never from the content, so nothing moves when it
 * arrives; and each box loads and fails by itself.
 */
export default function HomePage() {
  return (
    <PageFrame className={styles.board}>
      <SkillHints className={styles.main}>
        <LightBlock />
        <SectionErrorBoundary
          fallback={
            <ProjectRowFailed>
              <BoxNotice what="The projects" />
            </ProjectRowFailed>
          }
        >
          <Suspense fallback={<ProjectRowWaiting />}>
            <ProjectRow />
          </Suspense>
        </SectionErrorBoundary>
        <SectionErrorBoundary
          fallback={
            <SkillsBox>
              <p>The skills couldn&apos;t load right now.</p>
            </SkillsBox>
          }
        >
          <Suspense fallback={<SkillsBox />}>
            <SkillsLine />
          </Suspense>
        </SectionErrorBoundary>
      </SkillHints>
      <div className={styles.side}>
        <AboutBox />
        <SectionErrorBoundary
          fallback={
            <WritingTile>
              <BoxNotice what="The posts" />
            </WritingTile>
          }
        >
          <Suspense fallback={<WritingTile />}>
            <WritingBox />
          </Suspense>
        </SectionErrorBoundary>
        <ContactBox />
      </div>
      {/* For search engines only: nothing shows when it fails. */}
      <SectionErrorBoundary fallback={null}>
        <Suspense>
          <HomeStructuredData />
        </Suspense>
      </SectionErrorBoundary>
    </PageFrame>
  );
}
