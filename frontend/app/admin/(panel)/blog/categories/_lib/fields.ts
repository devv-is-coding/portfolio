import type { Field } from "@/lib/admin/fields";

export const CATEGORIES_FIELDS: readonly Field[] = [
  { kind: "text", name: "name", half: true, label: "Name", required: true, maxLength: 100 },
  { kind: "text", name: "slug", half: true, label: "Slug", maxLength: 120, hint: "Left empty: made from the name." },
];
