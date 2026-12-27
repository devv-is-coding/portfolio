"use server";

import { refresh, updateTag } from "next/cache";
import { parseFields } from "@/lib/admin/fields";
import type { FormState } from "@/lib/admin/form-state";
import { adminDelete, adminWrite } from "@/lib/admin/save";
import { CACHE_TAGS } from "@/lib/api/cache-tags";
import { ApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { asAdmin } from "@/lib/auth/session";
import { adminGalleryHref } from "@/lib/gallery";
import { idempotencyHeader } from "@/lib/idempotency";
import { folderFields, imageFields, NEW_FOLDER_FIELDS, PROJECT_FIELDS } from "./fields";

type Schemas = components["schemas"];
const TAGS = [CACHE_TAGS.projects];

export async function saveProject(id: number | null, _state: FormState, formData: FormData): Promise<FormState> {
  const body = parseFields(PROJECT_FIELDS, formData);
  if (id === null) {
    return adminWrite({
      call: (api) => api.POST("/admin/projects", { body: body as Schemas["ProjectCreate"] }),
      tags: TAGS,
      redirectTo: (project) => `/admin/projects/${project.id}`,
    });
  }
  return adminWrite({
    call: (api) =>
      api.PATCH("/admin/projects/{project_id}", {
        params: { path: { project_id: id } },
        body: body as Schemas["ProjectUpdate"],
      }),
    tags: TAGS,
  });
}

export async function deleteProject(id: number): Promise<void> {
  await adminDelete({
    call: (api) => api.DELETE("/admin/projects/{project_id}", { params: { path: { project_id: id } } }),
    tags: TAGS,
    redirectTo: "/admin/projects",
  });
}

/** Replaces the project's skills with the checked ones. */
export async function saveProjectSkills(id: number, _state: FormState, formData: FormData): Promise<FormState> {
  const skillIds = formData.getAll("ids").map(Number);
  return adminWrite({
    call: (api) =>
      api.PUT("/admin/projects/{project_id}/skills", {
        params: { path: { project_id: id } },
        body: { skill_ids: skillIds },
      }),
    tags: TAGS,
    message: "Skills saved.",
  });
}

const pictures = (count: number) => (count === 1 ? "1 picture" : `${count} pictures`);

/** An id chosen in a select, which sends text; nothing chosen is null (the gallery itself). */
function chosenId(value: unknown): number | null {
  return value === null ? null : Number(value);
}

/** Adds a folder to the gallery (`parentId` null) or inside another one, and opens it. */
export async function addFolder(
  projectId: number,
  parentId: number | null,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const body = { ...parseFields(NEW_FOLDER_FIELDS, formData), parent_id: parentId };
  return adminWrite({
    call: (api) =>
      api.POST("/admin/projects/{project_id}/folders", {
        params: { path: { project_id: projectId }, header: idempotencyHeader(formData) },
        body: body as Schemas["ProjectFolderCreate"],
      }),
    tags: TAGS,
    redirectTo: (folder) => adminGalleryHref(projectId, folder.id),
  });
}

export async function saveFolder(
  projectId: number,
  folderId: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const body = parseFields(folderFields(), formData);
  body.parent_id = chosenId(body.parent_id);
  return adminWrite({
    call: (api) =>
      api.PATCH("/admin/projects/{project_id}/folders/{folder_id}", {
        params: { path: { project_id: projectId, folder_id: folderId } },
        body: body as Schemas["ProjectFolderUpdate"],
      }),
    tags: TAGS,
  });
}

/** Deletes the folder with everything inside it and opens the folder it was in. */
export async function deleteFolder(projectId: number, folderId: number, parentId: number | null): Promise<void> {
  await adminDelete({
    call: (api) =>
      api.DELETE("/admin/projects/{project_id}/folders/{folder_id}", {
        params: { path: { project_id: projectId, folder_id: folderId } },
      }),
    tags: TAGS,
    redirectTo: adminGalleryHref(projectId, parentId),
  });
}

/**
 * Adds the ticked pictures (`ids`) to the end of a folder (null: the gallery itself), in the
 * order shown: one API call
 * each, one after the other, so their display order follows `firstOrder`. Pictures the API
 * refuses are reported; the others are still added.
 */
export async function addProjectImages(
  id: number,
  folderId: number | null,
  firstOrder: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const mediaIds = formData.getAll("ids").map(Number).filter((mediaId) => Number.isInteger(mediaId) && mediaId > 0);
  if (mediaIds.length === 0) {
    return { status: "failed", error: "Tick at least one picture first.", fieldErrors: {} };
  }
  const errors: string[] = [];
  for (const [index, mediaId] of mediaIds.entries()) {
    try {
      await asAdmin((api) =>
        api.POST("/admin/projects/{project_id}/images", {
          params: { path: { project_id: id }, header: idempotencyHeader(formData, mediaId) },
          body: { media_id: mediaId, folder_id: folderId, display_order: firstOrder + index, on_box: false },
        }),
      );
    } catch (error) {
      if (!(error instanceof ApiError)) {
        throw error;
      }
      errors.push(error.message);
    }
  }
  const added = mediaIds.length - errors.length;
  if (added > 0) {
    for (const tag of TAGS) {
      updateTag(tag);
    }
    refresh();
  }
  if (errors.length === 0) {
    return { status: "saved", message: `${pictures(added)} added.` };
  }
  const reasons = [...new Set(errors)].join(" ");
  return {
    status: "failed",
    error: added > 0 ? `${pictures(added)} added; ${pictures(errors.length)} couldn't be: ${reasons}` : `Nothing was added: ${reasons}`,
    fieldErrors: {},
  };
}

export async function saveProjectImage(
  projectId: number,
  imageId: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const body = parseFields(imageFields(), formData);
  body.folder_id = chosenId(body.folder_id);
  return adminWrite({
    call: (api) =>
      api.PATCH("/admin/projects/{project_id}/images/{image_id}", {
        params: { path: { project_id: projectId, image_id: imageId } },
        body: body as Schemas["ProjectImageUpdate"],
      }),
    tags: TAGS,
  });
}

export async function deleteProjectImage(projectId: number, imageId: number): Promise<void> {
  await adminDelete({
    call: (api) =>
      api.DELETE("/admin/projects/{project_id}/images/{image_id}", {
        params: { path: { project_id: projectId, image_id: imageId } },
      }),
    tags: TAGS,
  });
}
