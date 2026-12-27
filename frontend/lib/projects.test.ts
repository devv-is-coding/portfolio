import { describe, expect, it } from "vitest";
import type { Media, ProjectIndexEntry, ProjectSummary } from "@/lib/api/public";
import {
  boxPictures,
  countByType,
  isUpright,
  listMore,
  neighbours,
  openTab,
  projectColor,
  projectLine,
  projectName,
  projectTab,
  splitForHome,
  splitTitle,
} from "@/lib/projects";

const entry = (id: number, fields: Partial<ProjectIndexEntry> = {}): ProjectIndexEntry => ({
  id,
  slug: `p${id}`,
  title: `Project ${id}`,
  short_title: null,
  color: null,
  type: "work",
  skills: [],
  ...fields,
});

const INDEX: ProjectIndexEntry[] = [
  entry(1, { type: "personal", skills: ["react"] }),
  entry(2, { type: "personal" }),
  entry(3, { type: "hobby", skills: ["react", "godot"] }),
];

const picture = (width: number | null, height: number | null): Media => ({
  url: "https://ik.imagekit.io/x/a.png",
  mime_type: "image/png",
  width,
  height,
  alt_text: null,
});

describe("openTab", () => {
  it("opens the tab in the URL, even an empty one", () => {
    expect(openTab(INDEX, "work")).toBe("work");
    expect(openTab(INDEX, "hobby", "react")).toBe("hobby");
  });

  it("without one, opens the first tab that has projects", () => {
    expect(openTab(INDEX)).toBe("personal");
    expect(openTab(INDEX, "school")).toBe("personal");
  });

  it("follows a skill link to the first tab with a match", () => {
    expect(openTab(INDEX, undefined, "react")).toBe("personal");
    expect(openTab(INDEX, undefined, "godot")).toBe("hobby");
  });

  it("falls back to the first tab when nothing matches", () => {
    expect(openTab([])).toBe("work");
    expect(openTab(INDEX, undefined, "unknown")).toBe("work");
  });
});

describe("projectTab", () => {
  it("is the type asked for, or null for all projects", () => {
    expect([projectTab("hobby"), projectTab("school"), projectTab()]).toEqual(["hobby", null, null]);
  });
});

describe("countByType", () => {
  it("counts a tab's projects", () => {
    expect([countByType(INDEX, "work"), countByType(INDEX, "personal"), countByType(INDEX, "hobby")]).toEqual([0, 2, 1]);
  });

  it("counts all projects, and only those that use a skill", () => {
    expect(countByType(INDEX, null)).toBe(3);
    expect(countByType(INDEX, null, "react")).toBe(2);
    expect(countByType(INDEX, "personal", "react")).toBe(1);
    expect(countByType(INDEX, "work", "react")).toBe(0);
  });
});

describe("a project's name", () => {
  it("ends where the title starts to explain itself", () => {
    expect(splitTitle("DevvStack – multi-tenant platform")).toEqual({ name: "DevvStack", rest: "Multi-tenant platform" });
    expect(splitTitle("Shop - WordPress")).toEqual({ name: "Shop", rest: "WordPress" });
    expect(splitTitle("Orders: one list")).toEqual({ name: "Orders", rest: "One list" });
    expect(splitTitle("Orders: one list - for all")).toEqual({ name: "Orders", rest: "One list - for all" });
  });

  it("is the whole title when nothing splits it", () => {
    expect(splitTitle("Ani-Devv")).toEqual({ name: "Ani-Devv", rest: null });
    expect(splitTitle(": nameless")).toEqual({ name: ": nameless", rest: null });
    expect(splitTitle("Unfinished: ")).toEqual({ name: "Unfinished:", rest: null });
  });

  it("is the short name when there is one", () => {
    expect(projectName({ title: "Marathon Timing System", short_title: "Marathon" })).toBe("Marathon");
    expect(projectName({ title: "Shop - WordPress", short_title: null })).toBe("Shop");
  });
});

describe("projectLine", () => {
  const LONG = "A platform where every travel agency gets its own database, web address and staff accounts.";

  it("is the short line, else the start of the description", () => {
    expect(projectLine({ tagline: "Travel app", short_description: LONG })).toBe("Travel app");
    expect(projectLine({ tagline: null, short_description: "A small shop." })).toBe("A small shop.");
    expect(projectLine({ tagline: null, short_description: null })).toBeNull();
  });

  it("cuts a long description between two words, or inside a very long one", () => {
    expect(projectLine({ tagline: null, short_description: LONG })).toBe("A platform where every travel agency gets its own database…");
    expect(projectLine({ tagline: null, short_description: "x".repeat(80) })).toBe(`${"x".repeat(59)}…`);
    expect(projectLine({ tagline: null, short_description: "x".repeat(60) })).toBe("x".repeat(60));
  });
});

describe("projectColor", () => {
  it("is the chosen colour, else one that stays the same for the project", () => {
    expect(projectColor({ id: 1, color: "#1e3d7a" })).toBe("#1e3d7a");
    expect(projectColor({ id: 1, color: null })).toBe("#4f3d2d");
    expect(projectColor({ id: 8, color: null })).toBe("#430c1b");
  });
});

describe("a box's pictures", () => {
  const thumbnail = picture(1600, 1000);

  it("are the ticked ones, else the thumbnail, else none", () => {
    const ticked = [picture(400, 800), picture(400, 800)];
    expect(boxPictures({ box_images: ticked, thumbnail })).toEqual(ticked);
    expect(boxPictures({ box_images: [], thumbnail })).toEqual([thumbnail]);
    expect(boxPictures({ box_images: [], thumbnail: null })).toEqual([]);
  });

  it("knows an upright picture, and takes one of unknown size for a landscape one", () => {
    expect(isUpright(picture(400, 800))).toBe(true);
    expect(isUpright(picture(800, 800))).toBe(false);
    expect(isUpright(picture(null, null))).toBe(false);
  });
});

describe("the projects on the home page", () => {
  const list = (...featured: boolean[]) =>
    featured.map((is_featured, i) => ({ id: i + 1, is_featured })) as unknown as ProjectSummary[];
  const ids = ({ shown, more }: ReturnType<typeof splitForHome>) => [shown.map((p) => p.id), more.map((p) => p.id)];

  it("are the first three featured ones, filled up in display order", () => {
    expect(ids(splitForHome(list(false, true, false, true, false)))).toEqual([[2, 4, 1], [3, 5]]);
    expect(ids(splitForHome(list(true, true, true, true)))).toEqual([[1, 2, 3], [4]]);
    expect(ids(splitForHome(list(false, false, false)))).toEqual([[1, 2, 3], []]);
    expect(ids(splitForHome([]))).toEqual([[], []]);
  });

  it("names the next three and counts the others", () => {
    expect(listMore(["A", "B", "C"])).toBe("A, B, C");
    expect(listMore(["A", "B", "C", "D"])).toBe("A, B, C and 1 other");
    expect(listMore(["A", "B", "C", "D", "E"])).toBe("A, B, C and 2 others");
  });
});

describe("neighbours", () => {
  const fourteen = Array.from({ length: 14 }, (_, i) => entry(i + 1));
  const slugs = (slug: string) => neighbours(fourteen, slug).map((project) => project.slug);

  it("are the projects on the same page of the list", () => {
    expect(slugs("p8")).toEqual(["p7", "p8", "p9", "p10", "p11", "p12"]);
    expect(slugs("p14")).toEqual(["p13", "p14"]);
    expect(slugs("p1")).toHaveLength(6);
  });

  it("are the first ones for a project that isn't in the list yet", () => {
    expect(slugs("new")[0]).toBe("p1");
  });
});
