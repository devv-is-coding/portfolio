import type { Media, ProjectIndexEntry, ProjectSummary, ProjectType } from "@/lib/api/public";

/** The projects page's tabs, in order. */
export const PROJECT_TYPES = [
  { value: "work", label: "Work" },
  { value: "personal", label: "Personal" },
  { value: "hobby", label: "Hobby" },
] as const satisfies readonly { value: ProjectType; label: string }[];

/** The colours a project's box can have: dark enough for cream and gold letters on them. */
export const PROJECT_COLORS = [
  { value: "#430c1b", label: "Burgundy" },
  { value: "#4f3d2d", label: "Brown" },
  { value: "#11394a", label: "Teal" },
  { value: "#363c3d", label: "Grey" },
  { value: "#1e3d7a", label: "Navy" },
  { value: "#2a1626", label: "Plum" },
  { value: "#1c4433", label: "Green" },
  { value: "#6b2d15", label: "Rust" },
] as const satisfies readonly { value: string; label: string }[];

export function projectTypeLabel(type: ProjectType): string {
  return PROJECT_TYPES.find((option) => option.value === type)?.label ?? type;
}

/** The kind of project asked for (`?type=`); null: all of them. */
export function projectTab(requested?: string): ProjectType | null {
  return PROJECT_TYPES.find((option) => option.value === requested)?.value ?? null;
}

/** How many projects a tab holds (null: the one with all), with a skill only those that use it. */
export function countByType(index: readonly ProjectIndexEntry[], type: ProjectType | null, skill?: string): number {
  return index.filter((project) => (!type || project.type === type) && (!skill || project.skills.includes(skill))).length;
}

/**
 * The tab to open: the one asked for (`?type=`), else the first with projects (that use the
 * skill filtered on, if any), so a link such as /projects?skill=fastapi never lands on an
 * empty tab while another has matches. With nothing to show anywhere: the first tab.
 */
export function openTab(index: readonly ProjectIndexEntry[], requested?: string, skill?: string): ProjectType {
  const asked = PROJECT_TYPES.find((option) => option.value === requested);
  if (asked) {
    return asked.value;
  }
  const matches = skill ? index.filter((project) => project.skills.includes(skill)) : index;
  const first = PROJECT_TYPES.find((option) => countByType(matches, option.value) > 0);
  return (first ?? PROJECT_TYPES[0]).value;
}

// Where a title stops naming the project and starts explaining it: "Orders: one list for all".
const TITLE_BREAK = /: | - | – /;

/** The name in a project's title, and the explanation after it, if any. */
export function splitTitle(title: string): { name: string; rest: string | null } {
  const whole = title.trim();
  const at = whole.search(TITLE_BREAK);
  if (at <= 0) {
    return { name: whole, rest: null };
  }
  const rest = whole.slice(at).replace(TITLE_BREAK, "").trim();
  return { name: whole.slice(0, at), rest: rest.charAt(0).toUpperCase() + rest.slice(1) };
}

/** What a project is called on its box. */
export function projectName({ title, short_title }: Pick<ProjectSummary, "title" | "short_title">): string {
  return short_title ?? splitTitle(title).name;
}

const LINE_LENGTH = 60;

/** The one line under a project's name: its short line, else the start of its description. */
export function projectLine({
  tagline,
  short_description,
}: Pick<ProjectSummary, "tagline" | "short_description">): string | null {
  const line = tagline ?? short_description;
  if (!line || line.length <= LINE_LENGTH) {
    return line;
  }
  // One place is for the "…". The next letter decides whether the last word is whole.
  const start = line.slice(0, LINE_LENGTH);
  const lastSpace = start.lastIndexOf(" ");
  const cut = lastSpace > 0 ? start.slice(0, lastSpace) : start.slice(0, LINE_LENGTH - 1);
  return `${cut.replace(/[\s,;:-]+$/, "")}…`;
}

/** The colour of a project's box: the chosen one, else always the same one for this project. */
export function projectColor({ id, color }: Pick<ProjectSummary, "id" | "color">): string {
  return color ?? (PROJECT_COLORS[id % PROJECT_COLORS.length] ?? PROJECT_COLORS[0]).value;
}

/** The pictures on a project's box: the ticked ones, else its thumbnail. */
export function boxPictures({ box_images, thumbnail }: Pick<ProjectSummary, "box_images" | "thumbnail">): Media[] {
  if (box_images.length > 0) {
    return box_images;
  }
  return thumbnail ? [thumbnail] : [];
}

/** Whether a picture is taller than wide, like a phone's screen; unknown sizes count as wide. */
export function isUpright({ width, height }: Pick<Media, "width" | "height">): boolean {
  return width !== null && height !== null && height > width;
}

const ON_HOME = 3;

/** The home page's three projects (featured ones first, else the next in order), and the rest. */
export function splitForHome(projects: readonly ProjectSummary[]): { shown: ProjectSummary[]; more: ProjectSummary[] } {
  const featured = projects.filter((project) => project.is_featured);
  const others = projects.filter((project) => !project.is_featured);
  const shown = [...featured, ...others].slice(0, ON_HOME);
  return { shown, more: projects.filter((project) => !shown.includes(project)) };
}

/** The names behind "More": the next three and how many others there are. */
export function listMore(names: readonly string[]): string {
  const named = names.slice(0, ON_HOME).join(", ");
  const others = names.length - ON_HOME;
  return others > 0 ? `${named} and ${others} ${others === 1 ? "other" : "others"}` : named;
}

/** The projects that share a page of the list with this one. */
export function neighbours(index: readonly ProjectIndexEntry[], slug: string, size = 6): ProjectIndexEntry[] {
  const at = Math.max(0, index.findIndex((project) => project.slug === slug));
  const start = at - (at % size);
  return index.slice(start, start + size);
}
