import Link from "next/link";
import type { CSSProperties } from "react";
import { getProjectIndex } from "@/lib/api/public";
import { neighbours, projectColor, projectName } from "@/lib/projects";
import styles from "./project.module.css";

/** The other projects, one click away; with many, those on the same page of the list. */
export async function ProjectTabs({ slug }: { slug: string }) {
  const index = await getProjectIndex();
  const shown = neighbours(index, slug);
  if (shown.length < 2) {
    return null;
  }
  return (
    <nav aria-label="Projects" className={styles.tabs}>
      {shown.map((project) => (
        <Link
          key={project.id}
          href={`/projects/${project.slug}`}
          prefetch
          aria-current={project.slug === slug ? "page" : undefined}
          style={{ "--c": projectColor(project) } as CSSProperties}
        >
          <span>{projectName(project)}</span>
        </Link>
      ))}
      {index.length > shown.length && (
        <Link href="/projects" prefetch>
          <span>All {index.length} projects</span>
        </Link>
      )}
    </nav>
  );
}
