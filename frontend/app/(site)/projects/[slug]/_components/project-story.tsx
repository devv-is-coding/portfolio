import { Fragment } from "react";
import { Markdown, Prose } from "@/components/markdown";
import pageStyles from "@/components/site/page.module.css";
import { PageTurner } from "@/components/site/page-turner";
import { Tile } from "@/components/site/tile";
import type { ProjectDetail } from "@/lib/api/public";

const PARTS = [
  { title: "My role", key: "role" },
  { title: "The problem", key: "problem" },
  { title: "The result", key: "outcome" },
] as const;

/** Whether there is anything to tell. */
export const hasStory = (project: ProjectDetail) => Boolean(project.description) || PARTS.some(({ key }) => project[key]);

/** Role, problem and result, a sentence or two each, then the whole story. */
export function ProjectStory({ project }: { project: ProjectDetail }) {
  const parts = PARTS.filter(({ key }) => project[key]);
  return (
    <Tile tone="paper" className={pageStyles.box} aria-label="About this project">
      <PageTurner id={`story-${project.id}`} label="About this project" columns={2} reserve>
        {parts.length > 0 && (
          <Prose>
            {parts.map(({ title, key }) => (
              <Fragment key={key}>
                <h2>{title}</h2>
                <p>{project[key]}</p>
              </Fragment>
            ))}
          </Prose>
        )}
        {project.description && <Markdown>{project.description}</Markdown>}
      </PageTurner>
    </Tile>
  );
}
