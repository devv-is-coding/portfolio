import { describe, expect, it } from "vitest";
import type { Education, Experience } from "@/lib/api/public";
import { pathEntries, shortDegree } from "@/lib/path";

const job = (id: number, fields: Partial<Experience>): Experience => ({
  id,
  company: "A company",
  position: "Developer",
  employment_type: null,
  location: null,
  description: null,
  start_date: "2026-06-01",
  end_date: null,
  is_current: true,
  display_order: 0,
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
  ...fields,
});

const school = (id: number, fields: Partial<Education>): Education => ({
  id,
  institution: "A university",
  degree: null,
  field_of_study: null,
  description: null,
  start_date: null,
  end_date: null,
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
  ...fields,
});

describe("pathEntries", () => {
  it("puts jobs and schools in one list, newest first", () => {
    const entries = pathEntries(
      [job(1, { location: "Dumaguete City, Philippines" }), job(2, { position: "Intern", start_date: "2025-07-01", end_date: "2026-01-31" })],
      [school(1, { degree: "Bachelor of Science in Biology", start_date: "2022-09-01", end_date: "2026-06-01" })],
    );
    expect(entries).toEqual([
      { id: "job-1", year: "2026", title: "Developer", place: "A company", town: "Dumaguete City", period: "Jun 2026 to now" },
      { id: "job-2", year: "2025", title: "Intern", place: "A company", town: null, period: "Jul 2025 to Jan 2026" },
      { id: "school-1", year: "2022", title: "BS in Biology", place: "A university", town: null, period: "Sep 2022 to Jun 2026" },
    ]);
  });

  it("puts a school without a start date last", () => {
    const [first, last] = pathEntries([job(1, { start_date: "2010-01-01" })], [school(1, {})]);
    expect(first?.id).toBe("job-1");
    expect(last).toMatchObject({ id: "school-1", year: null, period: null });
  });

  it("names a school by its degree, else the field, else the school itself", () => {
    const titles = (fields: Partial<Education>) => pathEntries([], [school(1, fields)]).map(({ title, place }) => [title, place]);
    expect(titles({ field_of_study: "Biology" })).toEqual([["Biology", "A university"]]);
    expect(titles({})).toEqual([["A university", null]]);
  });
});

describe("shortDegree", () => {
  it.each([
    ["Bachelor of Science in Biology", "BS in Biology"],
    ["Bachelor of Arts in History", "BA in History"],
    ["Master of Science in Physics", "MS in Physics"],
    ["Diploma in Design", "Diploma in Design"],
    ["Bachelor of Sciences", "Bachelor of Sciences"],
  ])("writes %s as %s", (degree, expected) => {
    expect(shortDegree(degree)).toBe(expected);
  });
});
