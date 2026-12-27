import { Suspense } from "react";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { PageFrame } from "@/components/site/page-frame";
import { HomeSectionsSkeleton } from "@/components/skeletons";
import { pageMetadata } from "@/lib/metadata";
import { Hero } from "./_components/hero";
import { HomeAbout } from "./_components/home-about";
import { HomeStructuredData } from "./_components/home-structured-data";
import { SkillRows } from "./_components/skill-rows";
import { WorkStack } from "./_components/work-stack";
import { WritingRows } from "./_components/writing-rows";

export const metadata = pageMetadata({ path: "/" });

export default function HomePage() {
  return (
    <PageFrame>
      <Hero />
      {/*
        Below the fold. One boundary with a screen-tall fallback: when the page renders per
        request the sections stream in together, and the footer never jumps into view first.
      */}
      {/* The hero needs no data: if the API fails, only these sections show a notice. */}
      {/* below-fold: skipped (not laid out) until it nears the screen. The wrapper is in the
          first HTML, so it is skipped from the first layout; the sections stream in later, and
          on their own each was laid out once before being skipped (measured: ~100 ms of
          blocking time on a slow phone). */}
      <div className="below-fold">
        <SectionErrorBoundary>
          <Suspense fallback={<HomeSectionsSkeleton />}>
            <WorkStack />
            <SkillRows />
            <WritingRows />
            <HomeAbout />
            <HomeStructuredData />
          </Suspense>
        </SectionErrorBoundary>
      </div>
    </PageFrame>
  );
}
