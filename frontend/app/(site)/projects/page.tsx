import { Suspense } from "react";
import { RememberList } from "@/components/site/escape-key";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { PageHead, Tabs, TabsWaiting } from "@/components/site/page-head";
import { PageLinks } from "@/components/site/page-links";
import pageStyles from "@/components/site/page.module.css";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import { getProjectIndex, getProjects, getSkills, type ProjectType } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { countByType, PROJECT_TYPES, projectTab, projectTypeLabel } from "@/lib/projects";
import { firstParam, listHref, pageParam } from "@/lib/search-params";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { slugsWithProjects } from "@/lib/skills";
import { ProjectCard } from "./_components/project-card";
import styles from "./_components/projects.module.css";
import { SkillPicker } from "./_components/skill-picker";

export const metadata = pageMetadata({
  path: "/projects",
  title: "Web & Software Projects",
  description: `Projects by ${SITE.name}: a travel agency platform, an Android app, a Shopify store, a WordPress site and a race timing system, with tools and screenshots.`,
});

const PAGE_SIZE = 6;
// How wide a box is with so many on the page.
const SIZES = ["", "62vw", "48vw", "32vw", "48vw", "40vw", "32vw"];

type Props = Pick<PageProps<"/projects">, "searchParams">;

/** The projects as equal boxes. Every tab, skill and page is an address of its own. */
export default function ProjectsPage({ searchParams }: PageProps<"/projects">) {
  return (
    <PageFrame className={cn(pageStyles.page, pageStyles.withHead)}>
      <LevelUp to="/" />
      <PageHead title="Projects">
        <Suspense fallback={<FiltersWaiting />}>
          <Filters searchParams={searchParams} />
        </Suspense>
      </PageHead>
      <Suspense fallback={<Tile className={styles.none} />}>
        <ProjectList searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

async function readFilters(searchParams: Props["searchParams"]) {
  const params = await searchParams;
  return { type: projectTab(firstParam(params.type)), skill: firstParam(params.skill), page: pageParam(params.page) };
}

async function Filters({ searchParams }: Props) {
  const { type, skill } = await readFilters(searchParams);
  const [index, allSkills] = await Promise.all([getProjectIndex(), getSkills()]);
  const tab = (value: ProjectType | null, text: string) => ({
    text,
    href: listHref("/projects", { type: value ?? undefined, skill }),
    count: countByType(index, value, skill),
    current: value === type,
  });
  // Only skills that lead somewhere, and the one in the address, so it can be seen and dropped.
  const used = slugsWithProjects(index);
  const skills = allSkills.filter(({ slug }) => used.has(slug) || slug === skill).toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <Tabs label="Kind of project" items={[tab(null, "All"), ...PROJECT_TYPES.map(({ value, label }) => tab(value, label))]} />
      {skills.length > 0 && (
        <SkillPicker key={skill} skills={skills} current={skills.some(({ slug }) => slug === skill) ? skill : undefined} type={type ?? undefined} />
      )}
    </>
  );
}

function FiltersWaiting() {
  return (
    <>
      <TabsWaiting />
      <div className={styles.picker} />
    </>
  );
}

async function ProjectList({ searchParams }: Props) {
  const { type, skill, page } = await readFilters(searchParams);
  const filter = { type: type ?? undefined, skill };
  const { items, total, pages } = await getProjects({ ...filter, page, size: PAGE_SIZE });
  return (
    <div className={styles.list}>
      <RememberList href={listHref("/projects", { ...filter, page })} />
      {items.length > 0 ? (
        <div className={styles.cards} data-count={items.length}>
          {items.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              sizes={`(max-width: 640px) 94vw, (orientation: portrait) 94vw, ${SIZES[items.length]}`}
              isFirst={index === 0}
            />
          ))}
        </div>
      ) : (
        <Tile className={styles.none}>
          <Nothing type={type} skill={skill} isBeyondEnd={total > 0} />
        </Tile>
      )}
      <PageLinks page={page} pages={pages} href={(target) => listHref("/projects", { ...filter, page: target })} />
    </div>
  );
}

async function Nothing({ type, skill, isBeyondEnd }: { type: ProjectType | null; skill?: string; isBeyondEnd: boolean }) {
  if (!type && !skill && !isBeyondEnd) {
    return <p>No projects yet.</p>;
  }
  const kind = type ? `${projectTypeLabel(type).toLowerCase()} ` : "";
  const name = skill && ((await getSkills()).find(({ slug }) => slug === skill)?.name ?? skill);
  return (
    <>
      <p>{isBeyondEnd ? "Nothing on this page." : name ? `No ${kind}projects built with ${name}.` : `No ${kind}projects yet.`}</p>
      <SiteButton href="/projects" tone="cream">
        Show all projects
      </SiteButton>
    </>
  );
}
