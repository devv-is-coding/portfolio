import type { ContactValues } from "./actions";

/** What a letter can be about: the subject the owner gets, the words in the letter, and what to write. */
export const TOPICS = [
  { value: "A job", label: "a job", hint: "The role, the company, and whether it's remote or on-site." },
  { value: "A project", label: "a project", hint: "What you need built, and when you need it." },
  { value: "A question", label: "a question", hint: "What would you like to know?" },
] as const;

export const ANY_TOPIC_HINT = "Tell me about the role, the project or your question.";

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
