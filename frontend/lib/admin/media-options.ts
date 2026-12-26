import "server-only";
import type { components } from "@/lib/api/schema";
import { asAdmin } from "@/lib/auth/session";

/** A library file as a choice: its label for selects, its URL and size for thumbnails. */
export type MediaChoice = { id: number; label: string; url: string; width: number | null; height: number | null };

export type MediaOptions = {
  image: MediaChoice[];
  document: MediaChoice[];
};

export function toMediaChoice(item: components["schemas"]["MediaRead"]): MediaChoice {
  return {
    id: item.id,
    label: item.alt_text ? `${item.alt_text} (${item.file_path})` : item.file_path,
    url: item.url,
    width: item.width,
    height: item.height,
  };
}

// The API's largest page.
const ALL = 100;

/** Every file of a kind, newest first: a field must always offer the file it has now. */
async function choices(kind: "image" | "document"): Promise<MediaChoice[]> {
  const items: MediaChoice[] = [];
  for (let page = 1, pages = 1; page <= pages; page += 1) {
    const list = await asAdmin((api) => api.GET("/admin/media", { params: { query: { kind, page, size: ALL } } }));
    items.push(...list.items.map(toMediaChoice));
    pages = list.pages;
  }
  return items;
}

/** The media library as choices for media fields. */
export async function mediaOptions(): Promise<MediaOptions> {
  const [image, document] = await Promise.all([choices("image"), choices("document")]);
  return { image, document };
}
