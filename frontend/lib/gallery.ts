import type { Media, ProjectDetail } from "@/lib/api/public";
import { isUpright } from "@/lib/projects";

/*
 * A project's gallery is a tree: the API sends its folders and pictures as flat lists, linked
 * by `parent_id` and `folder_id`. The gallery itself is the root: no id (null) and no cover.
 */

export type GalleryFolder = ProjectDetail["folders"][number];
export type GalleryImage = ProjectDetail["images"][number];
export type Gallery = Pick<ProjectDetail, "folders" | "images">;

/** The root folder's name. */
export const GALLERY = "Gallery";

/** What is directly in a folder (null: the gallery itself), in display order. */
export function folderContents({ folders, images }: Gallery, folderId: number | null): Gallery {
  return {
    folders: folders.filter((folder) => folder.parent_id === folderId),
    images: images.filter((image) => image.folder_id === folderId),
  };
}

/** The folders from the gallery down to this one (itself last); null when it isn't there. */
export function folderPath(folders: readonly GalleryFolder[], folderId: number): GalleryFolder[] | null {
  const folder = folders.find((item) => item.id === folderId);
  if (!folder) {
    return null;
  }
  const above = folder.parent_id === null ? [] : folderPath(folders, folder.parent_id);
  return [...(above ?? []), folder];
}

/** Everything inside a folder, at any depth (the folder itself not included). */
export function everythingInside(gallery: Gallery, folderId: number): Gallery {
  const direct = folderContents(gallery, folderId);
  const deeper = direct.folders.map((folder) => everythingInside(gallery, folder.id));
  return {
    folders: [...direct.folders, ...deeper.flatMap((inside) => inside.folders)],
    images: [...direct.images, ...deeper.flatMap((inside) => inside.images)],
  };
}

const uniqueFiles = (files: readonly Media[]): Media[] => [...new Map(files.map((file) => [file.url, file])).values()];

// Small pictures beside the large one on a project's page.
const SMALL = 3;

/**
 * What a project's page shows of its pictures: a large one (the thumbnail, else a landscape
 * one), and small ones from the top of its gallery, folders first. `more`: there is more to
 * see than that, so the page needs a way to all `total` pictures.
 */
export function pagePictures({
  thumbnail,
  box_images,
  folders,
  images,
}: Pick<ProjectDetail, "thumbnail" | "box_images" | "folders" | "images">): {
  lead: Media | null;
  folders: GalleryFolder[];
  pictures: Media[];
  /** What can be looked at large, one after the other: `lead`, `pictures` and those that found no room. */
  set: Media[];
  total: number;
  more: boolean;
} {
  const all = images.map(({ image }) => image);
  const candidates = [...box_images, ...all];
  const lead = thumbnail ?? candidates.find((picture) => !isUpright(picture)) ?? candidates[0] ?? null;
  const top = folderContents({ folders, images }, null);
  const pictures = uniqueFiles(top.images.map(({ image }) => image)).filter(({ url }) => url !== lead?.url);
  const shownFolders = top.folders.slice(0, SMALL);
  return {
    lead,
    folders: shownFolders,
    pictures: pictures.slice(0, SMALL - shownFolders.length),
    set: lead ? [lead, ...pictures] : pictures,
    total: uniqueFiles(lead ? [lead, ...all] : all).length,
    more: top.folders.length > 0 || pictures.length > SMALL,
  };
}

function counted(count: number, noun: string): string | null {
  if (count === 0) {
    return null;
  }
  return count === 1 ? `1 ${noun}` : `${count} ${noun}s`;
}

/** "2 folders · 5 pictures"; "Empty" without any. */
export function describeContents({ folders, images }: Gallery): string {
  return [counted(folders.length, "folder"), counted(images.length, "picture")].filter(Boolean).join(" · ") || "Empty";
}

/**
 * The folders something can move to, as a select's choices named by their path ("Tenant /
 * Staff"), in tree order. A folder can't go inside itself: pass it to leave it and everything
 * in it out.
 */
export function folderOptions(folders: readonly GalleryFolder[], moving?: number): { value: string; label: string }[] {
  const below = (parentId: number | null, prefix: string): { value: string; label: string }[] =>
    folders
      .filter((folder) => folder.parent_id === parentId && folder.id !== moving)
      .flatMap((folder) => {
        const label = `${prefix}${folder.name}`;
        return [{ value: String(folder.id), label }, ...below(folder.id, `${label} / `)];
      });
  return below(null, "");
}

/** The public page of a folder; null: the gallery itself. */
export function galleryHref(projectSlug: string, folderId: number | null): string {
  const root = `/projects/${projectSlug}/gallery`;
  return folderId === null ? root : `${root}/${folderId}`;
}

/** The admin page of a folder; null: the gallery itself. */
export function adminGalleryHref(projectId: number, folderId: number | null): string {
  const root = `/admin/projects/${projectId}/gallery`;
  return folderId === null ? root : `${root}/${folderId}`;
}
