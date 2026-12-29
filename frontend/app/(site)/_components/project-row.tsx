import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ProjectArt } from "@/components/site/project-art";
import { SharedBox } from "@/components/site/shared-box";
import { cn } from "@/lib/cn";
import { getProjects, type ProjectSummary, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { boxPictures, listMore, projectColor, projectLine, projectName, splitForHome } from "@/lib/projects";
import styles from "./board.module.css";

// "More" shows the pictures of the next three.
const SMALL_PICTURES = 3;
const ART_SIZES = "(max-width: 640px) 71vw, (orientation: portrait) 36vw, 28vw";
const SMALL_ART_SIZES = "(max-width: 640px) 45vw, 18vw";

type BoxStyle = CSSProperties & { "--c"?: string; "--n"?: number };

function Row({ boxes, children }: { boxes: number; children: ReactNode }) {
  return (
    <section data-project-row aria-label="Projects" className={styles.four} style={{ "--n": boxes } as BoxStyle}>
      {children}
    </section>
  );
}

/** Three projects in their colours, and "More" for the rest. Nothing without projects. */
export async function ProjectRow() {
  await readAtRequestTimeWithoutApi();
  const { items } = await getProjects({ size: 100 });
  const { shown, more } = splitForHome(items);
  if (shown.length === 0) {
    return null;
  }
  return (
    <Row boxes={shown.length + (more.length > 0 ? 1 : 0)}>
      {shown.map((project) => (
        <ProjectBox key={project.id} project={project} />
      ))}
      {more.length > 0 && <MoreBox projects={more} />}
    </Row>
  );
}

/** The same four boxes, empty. */
export function ProjectRowWaiting() {
  return (
    <Row boxes={4}>
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} className={styles.sq} />
      ))}
    </Row>
  );
}

/** The row's place with a message in it. */
export function ProjectRowFailed({ children }: { children: ReactNode }) {
  return (
    <Row boxes={1}>
      <div className={cn(styles.sq, styles.failed)}>{children}</div>
    </Row>
  );
}

const slugs = (projects: readonly ProjectSummary[]) => [...new Set(projects.flatMap((project) => project.skills.map((skill) => skill.slug)))].join(" ");

function ProjectBox({ project }: { project: ProjectSummary }) {
  const line = projectLine(project);
  return (
    <SharedBox name={`project-${project.id}`}>
      <Link
        href={`/projects/${project.slug}`}
        prefetch
        data-settle
        data-tilt
        data-light
        data-skills={slugs([project])}
        className={styles.sq}
        style={{ "--c": projectColor(project) } as BoxStyle}
      >
        <ProjectArt pictures={boxPictures(project)} skills={project.skills.map((skill) => skill.name)} sizes={ART_SIZES} />
        <span className={styles.label}>
          <b>{projectName(project)}</b>
          {line && <span className={styles.says}>{line}</span>}
        </span>
      </Link>
    </SharedBox>
  );
}

function MoreBox({ projects }: { projects: readonly ProjectSummary[] }) {
  const small = projects.slice(0, SMALL_PICTURES);
  return (
    <Link href="/projects" prefetch data-settle data-tilt data-light data-skills={slugs(projects)} className={cn(styles.sq, styles.more)}>
      <span className={styles.minis} style={{ "--n": small.length } as BoxStyle}>
        {small.map((project) => (
          <span key={project.id} className={styles.mini} style={{ "--c": projectColor(project) } as BoxStyle}>
            <ProjectArt pictures={boxPictures(project).slice(0, 1)} skills={project.skills.map((skill) => skill.name)} sizes={SMALL_ART_SIZES} />
          </span>
        ))}
      </span>
      <span className={styles.label}>
        <b>More</b>
        <span className={styles.says}>{listMore(projects.map(projectName))}</span>
      </span>
    </Link>
  );
}
