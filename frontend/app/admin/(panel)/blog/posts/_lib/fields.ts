import type { Field } from "@/lib/admin/fields";
import { PUBLICATION_STATUS_OPTIONS } from "@/lib/admin/options";

/** The post form; the categories are the select's choices (parsing works without them). */
export function postFields(categories: readonly { id: number; name: string }[] = []): readonly Field[] {
  return [
    { kind: "text", name: "title", half: true, label: "Title", required: true, maxLength: 255 },
    { kind: "text", name: "slug", half: true, label: "Slug", maxLength: 280, hint: "The URL: /blog/<slug>. Left empty: made from the title." },
    { kind: "select", name: "status", side: true, half: true, label: "Status", required: true, options: PUBLICATION_STATUS_OPTIONS, hint: "Only published posts show on the site." },
    {
      kind: "select",
      name: "category_id",
      side: true,
      half: true,
      label: "Category",
      options: categories.map((category) => ({ value: String(category.id), label: category.name })),
    },
    { kind: "datetime", name: "published_at", side: true, label: "Published at (UTC)", hint: "Empty: set when you publish." },
    { kind: "textarea", name: "excerpt", label: "Excerpt", maxLength: 500, rows: 3, hint: "Shown in lists and search results." },
    { kind: "textarea", name: "content", label: "Content", required: true, maxLength: 200000, rows: 18, hint: "Markdown." },
    { kind: "media", name: "cover_media_id", side: true, label: "Cover image", mediaKind: "image" },
  ];
}
