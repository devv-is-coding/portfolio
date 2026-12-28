import type { Field } from "@/lib/admin/fields";

export const EXPERIENCE_FIELDS: readonly Field[] = [
  { kind: "text", name: "position", half: true, label: "Position", required: true, maxLength: 200 },
  { kind: "text", name: "company", half: true, label: "Company", required: true, maxLength: 200 },
  { kind: "text", name: "employment_type", half: true, label: "Employment type", maxLength: 50, hint: "e.g. full-time, contract." },
  { kind: "text", name: "location", half: true, label: "Location", maxLength: 150 },
  { kind: "date", name: "start_date", half: true, label: "Start date", required: true },
  { kind: "date", name: "end_date", half: true, label: "End date", hint: "Empty: the current job." },
  { kind: "textarea", name: "description", label: "Description", maxLength: 100000, hint: "Markdown." },
  { kind: "number", name: "display_order", label: "Display order", min: 0, max: 10000, hint: "Orders jobs with the same start date." },
];
