import Link from "next/link";
import type { CSSProperties } from "react";
import { MediaImage } from "@/components/media-image";
import { SharedBox } from "@/components/site/shared-box";
import type { ProjectSummary } from "@/lib/api/public";
import { formatWorkPeriod } from "@/lib/format";
import { boxPictures, isUpright, projectColor, projectLine, projectName, projectTypeLabel } from "@/lib/projects";
import styles from "./projects.module.css";

type ProjectCardProps = {
  project: ProjectSummary;
  sizes: string;
  /** The largest thing on a phone's screen when the page opens: its picture loads before all others. */
  isFirst: boolean;
};

/** A project in the list: its pictures in its colour, name and line on the left, kind and time on the right. */
export function ProjectCard({ project, sizes, isFirst }: ProjectCardProps) {
  const line = projectLine(project);
  const period = formatWorkPeriod(project.started_on, project.ended_on);
  return (
    <SharedBox name={`project-${project.id}`}>
      <Link href={`/projects/${project.slug}`} prefetch data-settle data-tilt className={styles.card} style={{ "--c": projectColor(project) } as CSSProperties}>
        <span data-light className={styles.inside}>
          <Art project={project} sizes={sizes} isFirst={isFirst} />
          <span className={styles.label}>
            <span className={styles.words}>
              <h2>{projectName(project)}</h2>
              {line && <span className={styles.line}>{line}</span>}
            </span>
            <span className={styles.kind}>
              <span>{projectTypeLabel(project.project_type)}</span>
              {period && <span>{period}</span>}
            </span>
          </span>
        </span>
      </Link>
    </SharedBox>
  );
}

/**
 * Landscape pictures one above the other, or phone screens side by side: as many as the box has
 * room for (the style sheet decides). Without pictures the skills in large letters. Decoration:
 * the words beside it say what the project is.
 */
function Art({ project, sizes, isFirst }: ProjectCardProps) {
  const pictures = boxPictures(project);
  const landscape = pictures.filter((picture) => !isUpright(picture));
  const shown = landscape.length > 0 ? landscape : pictures;
  return (
    <span data-clips data-rise aria-hidden="true" className={styles.art} data-shape={landscape.length > 0 ? "landscape" : "upright"} data-count={shown.length}>
      {shown.map((picture, index) => (
        // The same picture may be there twice.
        <MediaImage
          key={index}
          src={picture.url}
          alt=""
          width={picture.width}
          height={picture.height}
          sizes={sizes}
          loading={isFirst && index === 0 ? "eager" : "lazy"}
          fetchPriority={isFirst && index === 0 ? "high" : undefined}
        />
      ))}
      {shown.length === 0 && <span className={styles.skills}>{project.skills.map((skill) => skill.name).join(" ")}</span>}
    </span>
  );
}
