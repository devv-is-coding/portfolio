import { Suspense } from "react";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import pageStyles from "@/components/site/page.module.css";
import { SharedBox } from "@/components/site/shared-box";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { Letter } from "./_components/letter";
import { MyTime, Ways, WaysWaiting } from "./_components/ways";
import styles from "./_components/letter.module.css";

export const metadata = pageMetadata({
  path: "/contact",
  title: "Contact a Full-Stack Developer",
  description: `Contact ${SITE.name}, a full-stack developer in the Philippines, about a full-stack or backend role, a freelance project or a question.`,
});

/** A letter to fill in, and beside it the other ways to get in touch. The letter needs no data. */
export default function ContactPage() {
  return (
    <PageFrame className={cn(pageStyles.page, styles.contact)}>
      <LevelUp to="/" />
      <SharedBox name="contact">
        <Letter />
      </SharedBox>
      <div className={styles.ways}>
        <SectionErrorBoundary fallback={<MyTime location={null} />}>
          <Suspense fallback={<WaysWaiting />}>
            <Ways />
          </Suspense>
        </SectionErrorBoundary>
      </div>
    </PageFrame>
  );
}
