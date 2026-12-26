"use server";

import { parseFields } from "@/lib/admin/fields";
import type { FormState } from "@/lib/admin/form-state";
import { adminDelete, adminWrite } from "@/lib/admin/save";
import { CACHE_TAGS } from "@/lib/api/cache-tags";
import { ApiError } from "@/lib/api/errors";
import type { components } from "@/lib/api/schema";
import { MEDIA_FIELDS } from "./fields";

type Schemas = components["schemas"];
// Media shows up anywhere (avatar, thumbnails, covers, icons): a change refreshes every page.
const ALL_TAGS = Object.values(CACHE_TAGS);

export async function saveMediaAlt(id: number, _state: FormState, formData: FormData): Promise<FormState> {
  const body = parseFields(MEDIA_FIELDS, formData);
  return adminWrite({
    call: (api) =>
      api.PATCH("/admin/media/{media_id}", { params: { path: { media_id: id } }, body: body as Schemas["MediaUpdate"] }),
    tags: ALL_TAGS,
  });
}

/**
 * Deletes the file: pages that used it lose that image; ImageKit removes it in the background.
 * A gallery folder's cover is refused (409): the answer says which folder needs another one.
 */
export async function deleteMedia(id: number): Promise<{ error: string } | void> {
  try {
    await adminDelete({
      call: (api) => api.DELETE("/admin/media/{media_id}", { params: { path: { media_id: id } } }),
      tags: ALL_TAGS,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      return { error: error.message };
    }
    throw error;
  }
}
