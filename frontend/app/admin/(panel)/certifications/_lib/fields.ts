import type { Field } from "@/lib/admin/fields";

export const CERTIFICATIONS_FIELDS: readonly Field[] = [
  { kind: "text", name: "name", half: true, label: "Name", required: true, maxLength: 200 },
  { kind: "text", name: "issuing_organization", half: true, label: "Issuing organization", required: true, maxLength: 200 },
  { kind: "text", name: "credential_id", half: true, label: "Credential ID", maxLength: 150 },
  { kind: "text", name: "credential_url", half: true, label: "Credential URL", inputType: "url", maxLength: 2048 },
  { kind: "date", name: "issued_at", half: true, label: "Issued" },
  { kind: "date", name: "expires_at", half: true, label: "Expires", hint: "Empty: doesn't expire." },
  {
    kind: "media",
    name: "image_media_id",
    label: "Certificate picture",
    mediaKind: "image",
    upload: true,
    hint: 'Pick one from the media library or upload a new one. Visitors open it with "View certificate".',
  },
];
