import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FolderCard } from "@/components/folder-card";
import { GalleryTrail } from "@/components/gallery-trail";
import { JsonLd } from "@/components/json-ld";
import { MediaImage } from "@/components/media-image";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { getProject } from "@/lib/api/public";
import { describeContents, folderContents, folderPath, GALLERY, galleryHref } from "@/lib/gallery";
import { pageMetadata } from "@/lib/metadata";
import { breadcrumbs } from "@/lib/structured-data";

// The first row of folders is on screen at once; its covers aren't lazy.
const FIRST_ROW = 3;

/** The project and the way down to one of its folders (none: the gallery), or null if either is missing. */
async function readFolder(slug: string, folderId: number | null) {
  const project = await getProject(slug);
  const path = project && (folderId === null ? [] : folderPath(project.folders, folderId));
  return project && path ? { project, path } : null;
}

export async function galleryMetadata(slug: string, folderId: number | null): Promise<Metadata> {
  const found = await readFolder(slug, folderId);
  if (!found) {
    return { title: "Folder not found" };
  }
  const { project, path } = found;
  const folder = path.at(-1);
  return pageMetadata({
    path: galleryHref(slug, folderId),
    title: folder ? `${folder.name}: ${project.title} ${GALLERY}` : `${project.title} ${GALLERY}`,
    description: `Pictures of ${project.title}${folder ? `: ${path.map((step) => step.name).join(", ")}` : ""}.`,
    image: folder?.cover ?? project.thumbnail,
  });
}

/** One gallery folder (null: the gallery itself): the folders inside it, then its pictures. */
export async function GalleryView({ slug, folderId }: { slug: string; folderId: number | null }) {
  const found = await readFolder(slug, folderId);
  if (!found) {
    notFound();
  }
  const { project, path } = found;
  const contents = folderContents(project, folderId);
  const { folders, images } = contents;
  const projectPath = `/projects/${slug}`;

  return (
    <Container className="flex min-h-svh flex-col gap-12 py-16 sm:py-24">
      <JsonLd
        nodes={[
          breadcrumbs([
            { name: "Projects", path: "/projects" },
            { name: project.title, path: projectPath },
            { name: GALLERY, path: galleryHref(slug, null) },
            ...path.map((step) => ({ name: step.name, path: galleryHref(slug, step.id) })),
          ]),
        ]}
      />
      <header className="flex flex-col gap-6">
        <GalleryTrail
          project={{ href: projectPath, title: project.title }}
          path={path}
          href={(id) => galleryHref(slug, id)}
        />
        <h1 className="font-display text-[clamp(3rem,8vw,7.5rem)] leading-[0.88] tracking-[-0.035em] wrap-anywhere">
          {path.at(-1)?.name ?? GALLERY}
        </h1>
        <p className="font-semibold text-muted">{describeContents(contents)}</p>
      </header>
      {folders.length > 0 && (
        <section aria-label="Folders" className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((folder, index) => (
            <FolderCard
              key={folder.id}
              href={galleryHref(slug, folder.id)}
              name={folder.name}
              details={describeContents(folderContents(project, folder.id))}
            >
              <MediaImage
                src={folder.cover.url}
                // The name right under it says what the folder is.
                alt={folder.cover.alt_text ?? ""}
                width={folder.cover.width}
                height={folder.cover.height}
                sizes="(min-width: 1024px) 390px, (min-width: 640px) 50vw, 100vw"
                loading={index < FIRST_ROW ? "eager" : "lazy"}
                className="aspect-[16/10] w-full object-cover object-top transition-transform duration-700 ease-(--ease-enter) pointer-fine:group-hover:scale-[1.035]"
              />
            </FolderCard>
          ))}
        </section>
      )}
      {images.length > 0 && (
        <section aria-label="Pictures" className="grid gap-6 md:grid-cols-2">
          {images.map(({ id, image }, index) => (
            // No scroll entrance: whoever opens a folder wants its pictures at once.
            <div key={id} className="h-fit overflow-hidden rounded-card border border-line">
              <MediaImage
                src={image.url}
                alt={image.alt_text ?? ""}
                width={image.width}
                height={image.height}
                sizes="(min-width: 768px) 600px, 100vw"
                loading={folders.length === 0 && index < 2 ? "eager" : "lazy"}
                className="block h-auto w-full"
              />
            </div>
          ))}
        </section>
      )}
      {folders.length === 0 && images.length === 0 && (
        <EmptyState title="Nothing in here yet">The pictures are on their way.</EmptyState>
      )}
    </Container>
  );
}
