import type { Field } from "@/lib/admin/fields";
import { PUBLICATION_STATUS_OPTIONS } from "@/lib/admin/options";
import { folderOptions, GALLERY, type GalleryFolder } from "@/lib/gallery";
import { PROJECT_COLORS, PROJECT_TYPES } from "@/lib/projects";

export const PROJECT_FIELDS: readonly Field[] = [
  { kind: "text", name: "title", half: true, label: "Title", required: true, maxLength: 200 },
  { kind: "text", name: "slug", half: true, label: "Slug", maxLength: 220, hint: "The URL: /projects/<slug>. Left empty: made from the title." },
  { kind: "text", name: "short_title", half: true, label: "Short name", maxLength: 40, hint: "For the boxes. Left empty: the first part of the title." },
  { kind: "text", name: "tagline", half: true, label: "Short line", maxLength: 60, hint: "One line under the name on the boxes. Left empty: the start of the short description." },
  { kind: "textarea", name: "short_description", label: "Short description", maxLength: 500, rows: 3, hint: "For the project page, search engines and link previews: one or two sentences." },
  { kind: "text", name: "role", half: true, label: "My role", maxLength: 200, hint: "e.g. Full-stack developer, solo." },
  { kind: "text", name: "live_url", half: true, label: "Live URL", inputType: "url", maxLength: 2048 },
  { kind: "text", name: "repository_url", half: true, label: "Repository URL", inputType: "url", maxLength: 2048 },
  { kind: "textarea", name: "problem", half: true, label: "The problem", maxLength: 500, rows: 3, hint: "A sentence or two: what needed solving." },
  { kind: "textarea", name: "outcome", half: true, label: "The result", maxLength: 500, rows: 3, hint: "A sentence or two: what changed." },
  { kind: "textarea", name: "description", label: "Description", maxLength: 100000, rows: 14, hint: "Markdown." },
  { kind: "select", name: "status", side: true, half: true, label: "Status", required: true, options: PUBLICATION_STATUS_OPTIONS, hint: "Only published projects show on the site." },
  { kind: "select", name: "project_type", side: true, half: true, label: "Type", required: true, options: PROJECT_TYPES, hint: "The tab it is under on the projects page." },
  { kind: "datetime", name: "published_at", side: true, label: "Published at (UTC)", hint: "Empty: set when you publish." },
  { kind: "checkbox", name: "is_featured", side: true, label: "Featured on the home page" },
  { kind: "media", name: "thumbnail_media_id", side: true, label: "Thumbnail", mediaKind: "image" },
  { kind: "select", name: "color", side: true, half: true, label: "Box colour", options: PROJECT_COLORS, emptyLabel: "Automatic" },
  { kind: "number", name: "display_order", side: true, half: true, label: "Order", min: 0, max: 10000, hint: "Lower comes first." },
  { kind: "date", name: "started_on", side: true, half: true, label: "Work started", hint: "Cards and the project page show the month and year." },
  { kind: "date", name: "ended_on", side: true, half: true, label: "Work ended", hint: "Empty: still going." },
];

/** A gallery picture; the project's folders are the choices (parsing works without them). */
export function imageFields(folders: readonly GalleryFolder[] = []): readonly Field[] {
  return [
    { kind: "text", name: "alt_text", label: "Alt text", maxLength: 255 },
    { kind: "select", name: "folder_id", label: "Folder", options: folderOptions(folders), emptyLabel: GALLERY },
    { kind: "number", name: "display_order", label: "Display order", min: 0, max: 10000 },
    { kind: "checkbox", name: "on_box", label: "Show on the project's box", hint: "Up to three. None ticked: the thumbnail." },
  ];
}

export const NEW_FOLDER_FIELDS: readonly Field[] = [
  { kind: "text", name: "name", label: "Name", required: true, maxLength: 100 },
  { kind: "media", name: "cover_media_id", label: "Cover photo", mediaKind: "image", upload: true, required: true, hint: "Every folder needs one." },
  { kind: "number", name: "display_order", label: "Display order", min: 0, max: 10000, hint: "Lower comes first." },
];

/** An existing folder: also where it is. It can't go inside itself, so those aren't offered. */
export function folderFields(folders: readonly GalleryFolder[] = [], folderId?: number): readonly Field[] {
  return [
    ...NEW_FOLDER_FIELDS,
    { kind: "select", name: "parent_id", label: "Inside", options: folderOptions(folders, folderId), emptyLabel: GALLERY },
  ];
}
