import type { ContactValues } from "./actions";

export type NeededField = "name" | "message" | "email";
const NEEDED: readonly { field: NeededField; text: string }[] = [
  { field: "name", text: "your name" },
  { field: "message", text: "your message" },
  { field: "email", text: "your email" },
];
const EMAIL = /^\S+@\S+\.\S+$/;

/** What keeps a letter from being sent, in one sentence, and the fields it is about; null when complete. */
export function letterProblem(values: Pick<ContactValues, NeededField>): { text: string; fields: NeededField[] } | null {
  const missing = NEEDED.filter(({ field }) => !values[field].trim());
  if (missing.length > 0) {
    const list = new Intl.ListFormat("en").format(missing.map(({ text }) => text));
    return { text: `Still missing: ${list}.`, fields: missing.map(({ field }) => field) };
  }
  return EMAIL.test(values.email.trim()) ? null : { text: "That email address doesn't look complete.", fields: ["email"] };
}
