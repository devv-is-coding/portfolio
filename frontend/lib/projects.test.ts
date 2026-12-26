import { describe, expect, it } from "vitest";
import type { ProjectIndexEntry } from "@/lib/api/public";
import { countByType, openTab } from "@/lib/projects";

const INDEX: ProjectIndexEntry[] = [
  { type: "personal", skills: ["react"] },
  { type: "personal", skills: [] },
  { type: "hobby", skills: ["react", "godot"] },
];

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

describe("countByType", () => {
  it("counts a tab's projects", () => {
    expect([countByType(INDEX, "work"), countByType(INDEX, "personal"), countByType(INDEX, "hobby")]).toEqual([0, 2, 1]);
  });
});
