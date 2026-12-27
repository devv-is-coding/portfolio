import type { ProjectIndexEntry, Skill } from "@/lib/api/public";

export type SkillGroup = { category: string; skills: Skill[] };

/**
 * The slugs of the skills at least one of these projects uses. Only those lead somewhere as
 * a link or filter; the rest would open "No projects here".
 */
export function slugsWithProjects(index: readonly ProjectIndexEntry[]): ReadonlySet<string> {
  return new Set(index.flatMap((project) => project.skills));
}

const UNCATEGORIZED = "Other";

/**
 * Skills grouped by category, in the order the API returns them (display order): a group
 * appears where its first skill does, skills without a category come last as "Other".
 */
export function groupSkills(skills: readonly Skill[]): SkillGroup[] {
  const groups = new Map<string, Skill[]>();
  for (const skill of skills) {
    const category = skill.category?.trim() || UNCATEGORIZED;
    groups.set(category, [...(groups.get(category) ?? []), skill]);
  }
  const ordered = [...groups].map(([category, items]) => ({ category, skills: items }));
  return [
    ...ordered.filter((group) => group.category !== UNCATEGORIZED),
    ...ordered.filter((group) => group.category === UNCATEGORIZED),
  ];
}
