import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { LevelUp } from "@/components/site/level-up";
import { Mosaic, type MosaicItem } from "@/components/site/mosaic";
import { Tabs } from "@/components/site/page-head";
import { PageLinks } from "@/components/site/page-links";
import { PictureSet } from "@/components/site/picture-set";
import { FolderShot, PictureShot } from "@/components/site/shots";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import { getProject, type ProjectDetail } from "@/lib/api/public";
import { collageTiles } from "@/lib/collage";
import { everythingInside, folderContents, folderPath, GALLERY, type Gallery, type GalleryFolder, galleryHref } from "@/lib/gallery";
import { largePictures } from "@/lib/large-pictures";
import { pageMetadata } from "@/lib/metadata";
import { FOLDER_SHAPES } from "@/lib/mosaic";
import { groupOf, projectName, splitTitle } from "@/lib/projects";
import { listHref } from "@/lib/search-params";
import { breadcrumbs } from "@/lib/structured-data";
import styles from "./gallery.module.css";

const PAGE_SIZE = 15;
// Folders beside this one that fit next to its name.
const NEAR = 5;
const FOLDER_SHAPE = 1.5;
// For a picture whose size isn't known.
const USUAL_SHAPE = 16 / 9;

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

type GalleryViewProps = { slug: string; folderId: number | null; page: number };

/** One gallery folder (null: the gallery itself) as one collage: the folders in it, then its pictures. */
export async function GalleryView({ slug, folderId, page }: GalleryViewProps) {
  const found = await readFolder(slug, folderId);
  if (!found) {
    notFound();
  }
  const { project, path } = found;
  const projectPath = `/projects/${slug}`;
  const above = folderId === null ? projectPath : galleryHref(slug, path.at(-2)?.id ?? null);

  return (
    <>
      <LevelUp to={above} />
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
      <GalleryHead project={project} path={path} />
      <GalleryPage project={project} folderId={folderId} name={path.at(-1)?.name ?? GALLERY} above={above} page={page} />
    </>
  );
}

/** The way here, the folder's name, and the folders beside it. */
function GalleryHead({ project, path }: { project: ProjectDetail; path: readonly GalleryFolder[] }) {
  const folder = path.at(-1);
  const steps = [
    { name: projectName(project), href: `/projects/${project.slug}` },
    ...(folder ? [{ name: GALLERY, href: galleryHref(project.slug, null) }] : []),
    ...path.slice(0, -1).map((step) => ({ name: step.name, href: galleryHref(project.slug, step.id) })),
  ];
  const beside = folder ? folderContents(project, folder.parent_id).folders : [];
  const count = folder ? everythingInside(project, folder.id).images.length : project.images.length;
  return (
    <header className={styles.head}>
      <div className={styles.title}>
        <nav aria-label="Where you are">
          {steps.map((step) => (
            <span key={step.href}>
              <Link href={step.href} prefetch>{step.name}</Link>
              <span aria-hidden="true"> / </span>
            </span>
          ))}
        </nav>
        <h1>{folder?.name ?? GALLERY}</h1>
      </div>
      {folder && beside.length > 1 ? (
        <Tabs
          label="Folders beside this one"
          items={groupOf(beside, NEAR, ({ id }) => id === folder.id).map(({ id, name }) => ({
            href: galleryHref(project.slug, id),
            text: name,
            count: everythingInside(project, id).images.length,
            current: id === folder.id,
          }))}
        />
      ) : (
        count > 0 && (
          <p className={styles.count}>
            {count} {count === 1 ? "picture" : "pictures"}
          </p>
        )
      )}
    </header>
  );
}

type GalleryPageProps = { project: ProjectDetail; folderId: number | null; name: string; above: string; page: number };

/** One page of the folder. The picture view goes through all of the folder's pictures. */
function GalleryPage({ project, folderId, name, above, page }: GalleryPageProps) {
  const contents = folderContents(project, folderId);
  const total = contents.folders.length + contents.images.length;
  const items = tilesOf(project, contents, name, page);
  if (items.length === 0) {
    return (
      <Tile className={styles.none}>
        <p>{total > 0 ? "Nothing on this page." : "No pictures here yet."}</p>
        <SiteButton href={total > 0 ? galleryHref(project.slug, folderId) : above} tone="cream">
          {total > 0 ? "To the first page" : "Go back"}
        </SiteButton>
      </Tile>
    );
  }
  return (
    <div className={styles.page}>
      <PictureSet
        name={`${splitTitle(project.title).name}, ${name}`}
        pictures={largePictures(
          name,
          contents.images.map(({ image }) => image),
        )}
      >
        <div className={styles.collage}>
          <Mosaic items={items} />
        </div>
      </PictureSet>
      <PageLinks page={page} pages={Math.ceil(total / PAGE_SIZE)} href={(target) => listHref(galleryHref(project.slug, folderId), { page: target })} />
    </div>
  );
}

/** The tiles of one page: folders first, then pictures. */
function tilesOf(project: ProjectDetail, { folders, images }: Gallery, name: string, page: number): MosaicItem[] {
  const start = (page - 1) * PAGE_SIZE;
  const all = [
    ...folders.map((folder) => ({ ratio: FOLDER_SHAPE, folder })),
    ...images.map(({ image }, index) => ({ ratio: image.width && image.height ? image.width / image.height : USUAL_SHAPE, image, index })),
  ].slice(start, start + PAGE_SIZE);
  const rows = collageTiles(all.map(({ ratio }) => ratio));
  return all.flatMap((tile, place) => {
    const row = rows[place];
    if (!row) {
      return [];
    }
    const sizes = sizesOf(tile.ratio, all.length, row.imageShare);
    if ("folder" in tile) {
      const { folder } = tile;
      return {
        key: `folder-${folder.id}`,
        ratio: tile.ratio,
        shapes: FOLDER_SHAPES,
        row,
        content: (
          <FolderShot
            href={galleryHref(project.slug, folder.id)}
            name={folder.name}
            count={everythingInside(project, folder.id).images.length}
            cover={folder.cover}
            sizes={sizes}
          />
        ),
      };
    }
    const { image, index, ratio } = tile;
    return { key: `picture-${index}`, ratio, row, content: <PictureShot picture={image} name={name} index={index} sizes={sizes} isFirst={place === 0} /> };
  });
}

/** Roughly how wide a tile will be: on large screens all of them share the screen about evenly. */
function sizesOf(ratio: number, count: number, phoneShare: number): string {
  const share = (screenShape: number) => Math.min(100, Math.ceil(100 * Math.sqrt(ratio / (count * screenShape))));
  return `(max-width: 640px) ${Math.ceil(phoneShare * 100)}vw, (orientation: portrait) ${share(0.8)}vw, ${share(2.4)}vw`;
}
