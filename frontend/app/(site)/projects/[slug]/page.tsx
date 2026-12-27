import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FolderCard } from "@/components/folder-card";
import { JsonLd } from "@/components/json-ld";
import { Markdown } from "@/components/markdown";
import { MediaImage } from "@/components/media-image";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { ArticleSkeleton } from "@/components/skeletons";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { Tag } from "@/components/ui/tag";
import { getProject, type ProjectDetail } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { formatWorkPeriod } from "@/lib/format";
import { describeContents, folderContents, GALLERY, galleryHref } from "@/lib/gallery";
import { pageMetadata } from "@/lib/metadata";
import { projectTypeLabel } from "@/lib/projects";
import { listHref } from "@/lib/search-params";
import { breadcrumbs } from "@/lib/structured-data";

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
    <PageFrame>
      <LevelUp to="/projects" />
      <Suspense fallback={<ArticleSkeleton />}>
        <ProjectDetails params={params} />
      </Suspense>
    </PageFrame>
  );
}

async function ProjectDetails({ params }: Pick<PageProps<"/projects/[slug]">, "params">) {
  const project = await getProject((await params).slug);
  if (!project) {
    notFound();
  }
  const { thumbnail } = project;

  const period = formatWorkPeriod(project.started_on, project.ended_on);

  return (
    <article>
      <JsonLd
        nodes={[
          breadcrumbs([
            { name: "Projects", path: "/projects" },
            { name: project.title, path: `/projects/${project.slug}` },
          ]),
        ]}
      />
      <Container className="flex flex-col gap-12 py-14 sm:py-20">
        <Link href={listHref("/projects", { type: project.project_type })} className="inline-flex w-fit items-center text-sm font-semibold text-muted hover:text-accent pointer-coarse:min-h-11">
          ← {projectTypeLabel(project.project_type)} projects
        </Link>
        <header className="flex flex-col gap-8">
          {(period || project.skills.length > 0) && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              {period && <p className="text-sm font-semibold text-muted">{period}</p>}
              {project.skills.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Built with">
                  {project.skills.map((skill) => (
                    <li key={skill.id}>
                      <Tag href={listHref("/projects", { skill: skill.slug })}>{skill.name}</Tag>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <h1 className="font-display text-[clamp(2.75rem,6.5vw,6rem)] leading-[0.88] tracking-[-0.035em]">{project.title}</h1>
          {project.short_description && (
            <p className="max-w-2xl text-xl leading-relaxed text-muted">{project.short_description}</p>
          )}
          {(project.live_url || project.repository_url) && (
            <div className="flex flex-wrap gap-3">
              {project.live_url && (
                <ButtonLink href={project.live_url} target="_blank" rel="noopener noreferrer">
                  Visit the site ↗
                </ButtonLink>
              )}
              {project.repository_url && (
                <ButtonLink href={project.repository_url} variant="secondary" target="_blank" rel="noopener noreferrer">
                  Source code ↗
                </ButtonLink>
              )}
            </div>
          )}
        </header>
        {thumbnail && (
          <div className="overflow-hidden rounded-card border border-line">
            <MediaImage
              src={thumbnail.url}
              alt={thumbnail.alt_text ?? ""}
              width={thumbnail.width}
              height={thumbnail.height}
              sizes="(min-width: 1280px) 1216px, 100vw"
              fetchPriority="high"
              loading="eager"
              className="block h-auto w-full"
            />
          </div>
        )}
        <ProjectSummaryBlock project={project} />
        {project.description && <Markdown className="max-w-3xl text-lg">{project.description}</Markdown>}
        <GalleryFolderLink project={project} />
      </Container>
    </article>
  );
}

// The gallery has no cover of its own: its card shows the first pictures in it.
const PREVIEWS = 4;

/** The project's gallery as one folder that opens its own page; left out while it's empty. */
function GalleryFolderLink({ project }: { project: ProjectDetail }) {
  const contents = folderContents(project, null);
  const previews = [
    ...contents.folders.map((folder) => ({ key: `folder-${folder.id}`, media: folder.cover })),
    ...contents.images.map(({ id, image }) => ({ key: `image-${id}`, media: image })),
  ].slice(0, PREVIEWS);
  if (previews.length === 0) {
    return null;
  }
  return (
    <section aria-label={GALLERY}>
      <FolderCard href={galleryHref(project.slug, null)} name={GALLERY} details={describeContents(contents)}>
        <div className="flex gap-1.5">
          {previews.map(({ key, media }, index) => (
            <MediaImage
              key={key}
              src={media.url}
              // Decorative: the pictures and their descriptions are on the gallery's page.
              alt=""
              width={media.width}
              height={media.height}
              sizes="(min-width: 768px) 300px, 50vw"
              loading="lazy"
              // Two on phones, up to four side by side on wider screens.
              className={cn("aspect-[4/3] min-w-0 flex-1 object-cover object-top", index > 1 && "max-md:hidden", previews.length === 1 && "md:aspect-[16/7]")}
            />
          ))}
        </div>
      </FolderCard>
    </section>
  );
}

// Column classes by how many of the three are filled, written out so Tailwind finds them.
const SUMMARY_COLUMNS = ["", "md:grid-cols-1", "md:grid-cols-2", "md:grid-cols-3"] as const;

/** Role, problem and result, a sentence or two each: the project at a glance. Empty ones are left out. */
function ProjectSummaryBlock({ project }: { project: ProjectDetail }) {
  const items = [
    { label: "My role", text: project.role },
    { label: "The problem", text: project.problem },
    { label: "The result", text: project.outcome },
  ].filter((item): item is { label: string; text: string } => Boolean(item.text));
  if (items.length === 0) {
    return null;
  }
  return (
    <dl className={`grid gap-8 ${SUMMARY_COLUMNS[items.length]}`}>
      {items.map((item, index) => (
        <div key={item.label} className="flex flex-col gap-4 border-t-[1.5px] border-paper/80 pt-5">
          <dt className="flex items-baseline gap-3">
            <span aria-hidden="true" className="font-display text-4xl leading-none text-accent">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="text-sm font-semibold text-muted">{item.label}</span>
          </dt>
          <dd className="max-w-prose text-lg leading-relaxed">{item.text}</dd>
        </div>
      ))}
    </dl>
  );
}
