import { Suspense } from "react";
import { PosterHeading } from "@/components/poster-heading";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { AboutSkeleton } from "@/components/skeletons";
import { Container } from "@/components/ui/container";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { SkillsOverview } from "@/app/(site)/_components/home-sections";
import {
  AboutStructuredData,
  CertificationsSection,
  EducationSection,
  ExperienceSection,
  ProfileIntro,
} from "./_components/about-sections";

export const metadata = pageMetadata({
  path: "/about",
  title: "Full-Stack Developer in the Philippines",
  description: `About ${SITE.name}, a full-stack developer in the Philippines: work experience, education and skills, with a résumé to download.`,
});

export default function AboutPage() {
  return (
    <PageFrame>
      <LevelUp to="/" />
      <Container className="pt-14 sm:pt-20">
        <PosterHeading as="h1" title="About me" />
      </Container>
      {/*
        One boundary for everything below the title, at least a screen tall, fallback and
        content alike: when the page renders per request, the sections stream in without
        pushing each other (or the footer) around. Measured: CLS 0.43 with one per section.
      */}
      <Suspense fallback={<AboutSkeleton />}>
        <div className="min-h-svh">
          <Container className="py-12 sm:py-16">
            <ProfileIntro />
          </Container>
          <ExperienceSection />
          <EducationSection />
          <CertificationsSection />
          <SkillsOverview />
          <AboutStructuredData />
        </div>
      </Suspense>
    </PageFrame>
  );
}
