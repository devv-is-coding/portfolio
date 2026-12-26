import type { ProjectIndexEntry, ProjectType } from "@/lib/api/public";

/** The projects page's tabs, in order. */
export const PROJECT_TYPES = [
  { value: "work", label: "Work" },
  { value: "personal", label: "Personal" },
  { value: "hobby", label: "Hobby" },
] as const satisfies readonly { value: ProjectType; label: string }[];

export function projectTypeLabel(type: ProjectType): string {
  return PROJECT_TYPES.find((option) => option.value === type)?.label ?? type;
}

export function countByType(index: readonly ProjectIndexEntry[], type: ProjectType): number {
  return index.filter((project) => project.type === type).length;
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
