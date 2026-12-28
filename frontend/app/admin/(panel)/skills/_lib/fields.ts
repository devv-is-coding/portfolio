import type { Field } from "@/lib/admin/fields";

export const SKILL_FIELDS: readonly Field[] = [
  { kind: "text", name: "name", half: true, label: "Name", required: true, maxLength: 100 },
  { kind: "text", name: "slug", half: true, label: "Slug", maxLength: 120, hint: "Left empty: made from the name." },
  { kind: "text", name: "category", half: true, label: "Category", maxLength: 100, hint: "Groups skills on the site, e.g. Backend." },
  { kind: "number", name: "display_order", half: true, label: "Display order", min: 0, max: 10000, hint: "Lower comes first." },
  { kind: "media", name: "icon_media_id", label: "Icon", mediaKind: "image" },
];
