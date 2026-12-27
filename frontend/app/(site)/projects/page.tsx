import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { ProjectCard } from "@/components/project-card";
import { PosterHeading } from "@/components/poster-heading";
import { LevelUp, RememberList } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { ProjectListSkeleton } from "@/components/skeletons";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { Tag } from "@/components/ui/tag";
import { getProjectIndex, getProjects, getSkills, type ProjectIndexEntry, type ProjectType } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { projectGridClass } from "@/lib/project-grid";
import { countByType, openTab, PROJECT_TYPES, projectTypeLabel } from "@/lib/projects";
import { firstParam, listHref, pageParam } from "@/lib/search-params";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { filterSkills } from "@/lib/skills";

export const metadata = pageMetadata({
  path: "/projects",
  title: "Web & Software Projects",
  description: `Projects by ${SITE.name}, a full-stack developer in the Philippines: what each one does, the tools behind it, screenshots and links.`,
});

const PAGE_SIZE = 12;
// Cards in the grid's first row on wide screens (projectGridClass: up to three columns).
const FIRST_ROW = 3;

export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return (
    <PageFrame>
      <LevelUp to="/" />
      <Container className="flex flex-col gap-12 py-14 sm:py-20">
      <PosterHeading as="h1" title="Projects" />
      {/* The fallback fills the screen, so the footer never jumps when the list streams in. */}
      <Suspense fallback={<ProjectListSkeleton />}>
        <ProjectList searchParams={searchParams} />
      </Suspense>
      </Container>
    </PageFrame>
  );
}

async function ProjectList({ searchParams }: Pick<PageProps<"/projects">, "searchParams">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const skill = firstParam(params.skill);
  const [allSkills, index] = await Promise.all([getSkills(), getProjectIndex()]);
  const type = openTab(index, firstParam(params.type), skill);
  const projects = await getProjects({ page, size: PAGE_SIZE, skill, type });
  // Only skills that lead to projects in this tab: the others opened "No projects here".
  const skills = filterSkills(allSkills, index.filter((project) => project.type === type), skill);

  // At least a screen tall, like the fallback: a short (empty) list never pulls the footer up.
  return (
    <div className="flex min-h-svh flex-col gap-10">
      <RememberList href={listHref("/projects", { type, skill, page })} />
      <ProjectTabs index={index} current={type} />
      {skills.length > 0 && (
        <nav aria-label="Filter by skill">
          <ul className="flex flex-wrap gap-2">
            <li>
              <Tag href={listHref("/projects", { type })} active={!skill}>
                All
              </Tag>
            </li>
            {skills.map((item) => (
              <li key={item.id}>
                <Tag href={listHref("/projects", { type, skill: item.slug })} active={item.slug === skill}>
                  {item.name}
                </Tag>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {projects.items.length > 0 ? (
        <div className={projectGridClass(projects.total)}>
          {projects.items.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              headingLevel="h2"
              sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
              // The first row is on screen at once, and its picture is the page's LCP.
              priority={index < FIRST_ROW}
            />
          ))}
        </div>
      ) : (
        <EmptyState title={skill || page > 1 ? "No projects here" : `No ${projectTypeLabel(type).toLowerCase()} projects yet`}>
          {skill || page > 1 ? "Try another filter or the first page." : "The first ones are on their way."}
        </EmptyState>
      )}
      <Pagination
        page={projects.page}
        pages={projects.pages}
        href={(target) => listHref("/projects", { type, skill, page: target })}
      />
    </div>
  );
}

/** Work, Personal and Hobby, each with how many projects it has. Links, so a tab can be shared. */
function ProjectTabs({ index, current }: { index: readonly ProjectIndexEntry[]; current: ProjectType }) {
  return (
    <nav aria-label="Project type" className="border-b border-line">
      <ul className="flex gap-6 sm:gap-10">
        {PROJECT_TYPES.map(({ value, label }) => (
          <li key={value}>
            <a
              href={listHref("/projects", { type: value })}
              aria-current={value === current ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-11 items-start gap-1.5 border-b-4 pb-3 font-display text-[clamp(1.375rem,2.8vw,2.125rem)] leading-none tracking-[-0.02em] transition-colors",
                value === current ? "border-accent text-paper" : "border-transparent text-muted hover:text-accent",
              )}
            >
              {label}
              <span className="text-sm leading-none tracking-normal text-accent">
                {countByType(index, value)}
                <span className="sr-only"> projects</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
