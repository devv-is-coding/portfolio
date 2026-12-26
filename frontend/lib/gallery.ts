import type { ProjectDetail } from "@/lib/api/public";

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
