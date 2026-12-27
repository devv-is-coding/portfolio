import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import pageStyles from "@/components/site/page.module.css";
import { Tile } from "@/components/site/tile";
import { getProject } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { pageMetadata } from "@/lib/metadata";
import { breadcrumbs } from "@/lib/structured-data";
import { ProjectLead } from "./_components/project-lead";
import { hasStory, ProjectStory } from "./_components/project-story";
import { ProjectTabs } from "./_components/project-tabs";
import styles from "./_components/project.module.css";

export async function generateMetadata({ params }: PageProps<"/projects/[slug]">): Promise<Metadata> {
  const project = await getProject((await params).slug);
  if (!project) {
    return { title: "Project not found" };
  }
  return pageMetadata({
    path: `/projects/${project.slug}`,
    title: project.title,
    description: project.short_description,
    image: project.thumbnail,
  });
}

/** Not prerendered per slug: the first visit renders and caches it (no API needed at build). */
export default function ProjectPage({ params }: PageProps<"/projects/[slug]">) {
  return (
    <PageFrame className={cn(pageStyles.page, styles.project)}>
      <LevelUp to="/projects" />
      <Suspense fallback={<ProjectWaiting />}>
        <Project params={params} />
      </Suspense>
    </PageFrame>
  );
}

async function Project({ params }: Pick<PageProps<"/projects/[slug]">, "params">) {
  const project = await getProject((await params).slug);
  if (!project) {
    notFound();
  }
  const isTold = hasStory(project);
  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbs([
            { name: "Projects", path: "/projects" },
            { name: project.title, path: `/projects/${project.slug}` },
          ]),
        ]}
      />
      <ProjectLead project={project} isAlone={!isTold} />
      {isTold && <ProjectStory project={project} />}
      <ProjectTabs slug={project.slug} />
    </>
  );
}

/** The page's boxes, empty. */
function ProjectWaiting() {
  return (
    <>
      <Tile />
      <Tile tone="paper" />
      <div className={styles.tabs}>
        <span />
      </div>
    </>
  );
}
