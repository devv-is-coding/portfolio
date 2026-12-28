import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/admin/admin-ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { MediaDialog } from "@/components/admin/media-dialog";
import { LargePicture, MediaTile, TILE_GRID } from "@/components/admin/media-tile";
import { ResourceForm } from "@/components/admin/resource-form";
import { FolderCard } from "@/components/folder-card";
import { GalleryTrail } from "@/components/gallery-trail";
import { MediaImage } from "@/components/media-image";
import { EmptyState } from "@/components/ui/empty-state";
import { type MediaChoice, mediaOptions } from "@/lib/admin/media-options";
import { adminItem } from "@/lib/admin/reads";
import {
  adminGalleryHref,
  describeContents,
  everythingInside,
  folderContents,
  folderPath,
  GALLERY,
  type GalleryFolder,
  type GalleryImage,
} from "@/lib/gallery";
import { addFolder, addProjectImages, deleteFolder, deleteProjectImage, saveFolder, saveProjectImage } from "../_lib/actions";
import { folderFields, imageFields, NEW_FOLDER_FIELDS } from "../_lib/fields";
import { GalleryPicker } from "./gallery-picker";

/** The display order that puts a new item after the last one. */
function nextOrder(items: readonly { display_order: number }[]): number {
  return Math.max(-1, ...items.map((item) => item.display_order)) + 1;
}

/** One folder of a project's gallery (null: the gallery itself): what is in it, and every way to change it. */
export async function GalleryManager({ projectId, folderId }: { projectId: number; folderId: number | null }) {
  const [project, media] = await Promise.all([
    adminItem((api) => api.GET("/admin/projects/{project_id}", { params: { path: { project_id: projectId } } })),
    mediaOptions(),
  ]);
  const path = folderId === null ? [] : folderPath(project.folders, folderId);
  if (!path) {
    notFound();
  }
  const folder = path.at(-1);
  const contents = folderContents(project, folderId);
  const { folders, images } = contents;
  const isEmpty = folders.length === 0 && images.length === 0;

  return (
    <>
      <div className="mb-6">
        <GalleryTrail
          project={{ href: `/projects/${projectId}`, title: project.title }}
          path={path}
          href={(id) => adminGalleryHref(projectId, id)}
        />
      </div>
      <PageHeader
        note={describeContents(contents)}
        title={folder?.name ?? GALLERY}
        action={
          folder && (
            <DeleteButton
              action={deleteFolder.bind(null, projectId, folder.id, folder.parent_id)}
              what={deletionOf(folder, describeContents(everythingInside(project, folder.id)))}
              label="Delete folder"
            />
          )
        }
      />
      <div className="flex flex-col gap-10">
        {isEmpty && <EmptyState title="Nothing in here yet">Add a folder or pictures below.</EmptyState>}
        {folders.length > 0 && (
          <section aria-label="Folders" className="grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {folders.map((item) => (
              <FolderCard
                key={item.id}
                href={adminGalleryHref(projectId, item.id)}
                name={item.name}
                details={describeContents(folderContents(project, item.id))}
              >
                <MediaImage
                  src={item.cover.url}
                  alt=""
                  width={item.cover.width}
                  height={item.cover.height}
                  sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 100vw"
                  className="aspect-[16/10] w-full object-cover object-top"
                />
              </FolderCard>
            ))}
          </section>
        )}
        {images.length > 0 && <Pictures projectId={projectId} images={images} folders={project.folders} />}
        <div className="flex flex-col gap-4">
          <Panel title={folder ? `New folder in ${folder.name}` : "New folder"}>
            <ResourceForm
              // A fresh form after adding one: the next folder starts without this one's cover.
              key={folders.length}
              fields={NEW_FOLDER_FIELDS}
              action={addFolder.bind(null, projectId, folderId)}
              values={{ display_order: nextOrder(folders) }}
              media={media}
              submitLabel="Create folder"
            />
          </Panel>
          <Panel title={`Add pictures to ${folder?.name ?? "the gallery"}`}>
            <Picker projectId={projectId} folderId={folderId} images={images} library={media.image} />
          </Panel>
          {folder && (
            <Panel title="Name, cover and place">
              <ResourceForm
                fields={folderFields(project.folders, folder.id)}
                action={saveFolder.bind(null, projectId, folder.id)}
                values={folder}
                media={media}
                submitLabel="Save folder"
              />
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function deletionOf(folder: GalleryFolder, inside: string): string {
  const files = "the files stay in the media library";
  return inside === "Empty"
    ? `the folder ${folder.name} (it is empty)`
    : `the folder ${folder.name} with everything in it: ${inside} (${files})`;
}

/** A form folded away until it's needed, so the folder's contents come first. */
function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-card border border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 font-semibold hover:text-accent [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-xl transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="border-t border-line p-5">{children}</div>
    </details>
  );
}

type PicturesProps = { projectId: number; images: readonly GalleryImage[]; folders: readonly GalleryFolder[] };

function Pictures({ projectId, images, folders }: PicturesProps) {
  const fields = imageFields(folders);
  return (
    <ul aria-label="Pictures" className={TILE_GRID}>
      {images.map((item) => (
        <li key={item.id}>
          <MediaDialog
            title={item.image.alt_text ?? "No alt text"}
            tile={
              <MediaTile
                image={item.image}
                name={item.image.alt_text}
                details={`Order ${item.display_order}${item.on_box ? " · on the box" : ""}`}
              />
            }
            picture={<LargePicture image={item.image} />}
          >
            <ResourceForm
              fields={fields}
              action={saveProjectImage.bind(null, projectId, item.id)}
              values={{
                alt_text: item.image.alt_text,
                folder_id: item.folder_id,
                display_order: item.display_order,
                on_box: item.on_box,
              }}
              submitLabel="Save picture"
            />
            <DeleteButton
              action={deleteProjectImage.bind(null, projectId, item.id)}
              what="this picture from the folder"
              label="Remove"
            />
          </MediaDialog>
        </li>
      ))}
    </ul>
  );
}

type PickerProps = {
  projectId: number;
  folderId: number | null;
  /** The folder's pictures: already added, so not offered again. */
  images: readonly GalleryImage[];
  library: readonly MediaChoice[];
};

function Picker({ projectId, folderId, images, library }: PickerProps) {
  if (library.length === 0) {
    return <p className="text-muted">No pictures in the library yet: upload them under Media first.</p>;
  }
  const inFolder = new Set(images.map((item) => item.media_id));
  return (
    <GalleryPicker action={addProjectImages.bind(null, projectId, folderId, nextOrder(images))}>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {library.map((choice) => {
          const added = inFolder.has(choice.id);
          return (
            <li key={choice.id}>
              <label
                className={
                  added
                    ? "flex h-full flex-col gap-2 rounded-xl border border-line p-2 opacity-50"
                    : "flex h-full cursor-pointer flex-col gap-2 rounded-xl border border-line p-2 hover:border-paper has-checked:border-accent has-checked:bg-accent/10 has-focus-visible:outline-2 has-focus-visible:outline-accent"
                }
              >
                <MediaImage
                  src={choice.url}
                  alt=""
                  width={choice.width}
                  height={choice.height}
                  sizes="(min-width: 1024px) 200px, 45vw"
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-lg bg-ink-raised object-contain"
                />
                <span className="flex items-start gap-2 text-xs">
                  <input type="checkbox" name="ids" value={choice.id} disabled={added} className="mt-0.5 accent-accent" />
                  <span className="break-all">{added ? `In this folder · ${choice.label}` : choice.label}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </GalleryPicker>
  );
}
