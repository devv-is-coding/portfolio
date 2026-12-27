import type { Education, Experience } from "@/lib/api/public";
import { formatWorkPeriod } from "@/lib/format";

/** A job or a school, as the home page lists them. */
export type PathEntry = {
  id: string;
  year: string | null;
  title: string;
  place: string | null;
  town: string | null;
  period: string | null;
};

const DEGREES: Readonly<Record<string, string>> = {
  "Bachelor of Science in ": "BS in ",
  "Bachelor of Arts in ": "BA in ",
  "Master of Science in ": "MS in ",
};

/** "BS in Biology" for "Bachelor of Science in Biology"; other degrees as they are. */
export function shortDegree(degree: string): string {
  const long = Object.keys(DEGREES).find((start) => degree.startsWith(start));
  return long ? `${DEGREES[long]}${degree.slice(long.length)}` : degree;
}

export const startYear = (start: string | null) => start?.slice(0, 4) ?? null;

/** Jobs and schools in one list, newest first; a school without a start date comes last. */
export function pathEntries(experiences: readonly Experience[], education: readonly Education[]): PathEntry[] {
  const jobs = experiences.map((job) => ({
    start: job.start_date,
    entry: {
      id: `job-${job.id}`,
      year: startYear(job.start_date),
      title: job.position,
      place: job.company,
      town: job.location?.split(",")[0]?.trim() || null,
      period: formatWorkPeriod(job.start_date, job.end_date),
    },
  }));
  const schools = education.map((school) => {
    const studied = school.degree ? shortDegree(school.degree) : school.field_of_study;
    return {
      start: school.start_date,
      entry: {
        id: `school-${school.id}`,
        year: startYear(school.start_date),
        title: studied ?? school.institution,
        place: studied ? school.institution : null,
        town: null,
        period: formatWorkPeriod(school.start_date, school.end_date),
      },
    };
  });
  return [...jobs, ...schools]
    .sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""))
    .map(({ entry }) => entry);
}
