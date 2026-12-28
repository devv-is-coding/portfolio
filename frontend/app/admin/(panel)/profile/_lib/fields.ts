import type { Field } from "@/lib/admin/fields";

export const PROFILE_FIELDS: readonly Field[] = [
  { kind: "text", name: "full_name", half: true, label: "Full name", required: true, maxLength: 150 },
  { kind: "text", name: "headline", half: true, label: "Headline", maxLength: 255, hint: "e.g. Full-stack developer." },
  { kind: "textarea", name: "biography", label: "Biography", maxLength: 10000, rows: 10, hint: "Markdown, shown on the About page." },
  { kind: "text", name: "location", half: true, label: "Location", maxLength: 150 },
  { kind: "text", name: "email", half: true, label: "Public email", inputType: "email", maxLength: 255, hint: "Shown on About and Contact." },
  { kind: "text", name: "phone", half: true, label: "Phone", maxLength: 30 },
  { kind: "media", name: "avatar_media_id", side: true, label: "Avatar", mediaKind: "image" },
  { kind: "media", name: "resume_media_id", side: true, label: "Résumé (PDF)", mediaKind: "document" },
];

export const SOCIAL_LINK_FIELDS: readonly Field[] = [
  { kind: "text", name: "platform", half: true, label: "Platform", required: true, maxLength: 50, hint: "Lowercase letters, digits and dashes, e.g. github, linkedin." },
  { kind: "number", name: "display_order", half: true, label: "Display order", min: 0, max: 10000 },
  { kind: "text", name: "url", label: "URL", inputType: "url", required: true, maxLength: 2048 },
];
