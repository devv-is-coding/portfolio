import Link from "next/link";
import type { CSSProperties } from "react";
import { PageTurner } from "@/components/site/page-turner";
import { SharedBox } from "@/components/site/shared-box";
import { SiteButton } from "@/components/site/site-button";
import type { ProjectDetail } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { formatWorkPeriod } from "@/lib/format";
import { projectColor, projectTypeLabel, splitTitle } from "@/lib/projects";
import { listHref } from "@/lib/search-params";
import { ProjectPictures } from "./project-pictures";
import styles from "./project.module.css";

// Longer names than this are set a size smaller.
const LONG_NAME = 24;

/** The project in its colour: what it is, what it was built with, where to find it, its pictures. */
export function ProjectLead({ project, isAlone }: { project: ProjectDetail; isAlone: boolean }) {
  const { name, rest } = splitTitle(project.title);
  const period = formatWorkPeriod(project.started_on, project.ended_on);
  return (
    <SharedBox name={`project-${project.id}`}>
      <section className={cn(styles.lead, isAlone && styles.alone)} style={{ "--c": projectColor(project) } as CSSProperties}>
        <div className={styles.say}>
          <PageTurner id={`project-${project.id}`} label={name} kind="list">
            <p className={styles.kind}>
              {projectTypeLabel(project.project_type)} project{period && `, ${period}`}
            </p>
            <h1 data-long={name.length > LONG_NAME || undefined}>{name}</h1>
            {rest && <p className={styles.rest}>{rest}</p>}
            {project.short_description && <p className={styles.summary}>{project.short_description}</p>}
            {project.skills.length > 0 && (
              <p className={styles.tools}>
                <span>Built with</span>{" "}
                {project.skills.map((skill, index) => (
                  <span key={skill.id}>
                    {index > 0 && ", "}
                    <Link href={listHref("/projects", { skill: skill.slug })}>{skill.name}</Link>
                  </span>
                ))}
              </p>
            )}
          </PageTurner>
          {(project.live_url || project.repository_url) && (
            <div className={styles.buttons}>
              {project.live_url && (
                <SiteButton href={project.live_url} external tone="cream">
                  Visit the site
                </SiteButton>
              )}
              {project.repository_url && (
                <SiteButton href={project.repository_url} external tone="line">
                  Source code
                </SiteButton>
              )}
            </div>
          )}
        </div>
        <ProjectPictures project={project} name={name} />
      </section>
    </SharedBox>
  );
}
