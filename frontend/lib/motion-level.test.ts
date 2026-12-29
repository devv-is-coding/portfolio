import { describe, expect, it } from "vitest";
import { LEVEL_KEY, LEVEL_SCRIPT, type MotionLevel } from "@/lib/motion-level";

const DAY_MS = 86_400_000;

type Device = {
  memory?: number;
  hasMouse?: boolean;
  savesData?: boolean;
  search?: string;
  /** What the browser remembers; `null` stands for a storage that throws (blocked). */
  stored?: Record<string, string> | null;
  tab?: Record<string, string>;
};

function storage(values: Record<string, string> | null) {
  const open = () => {
    if (!values) {
      throw new Error("SecurityError");
    }
    return values;
  };
  return {
    getItem: (key: string) => open()[key] ?? null,
    setItem: (key: string, value: string) => {
      open()[key] = value;
    },
  };
}

/** Runs the page's script against a stand-in browser: the level it chose, and why. */
function choose({ memory, hasMouse = false, savesData, search = "", stored = {}, tab = {} }: Device) {
  const dataset: Record<string, string> = {};
  const run = new Function("document", "navigator", "location", "matchMedia", "localStorage", "sessionStorage", LEVEL_SCRIPT);
  run(
    { documentElement: { dataset } },
    { deviceMemory: memory, connection: savesData === undefined ? undefined : { saveData: savesData } },
    { search },
    () => ({ matches: hasMouse }),
    storage(stored),
    storage(stored && tab),
  );
  return dataset;
}

const firstLevel = (device: Device) => choose(device).level;

const remembered = (level: string, ageMs = 0) => ({ [LEVEL_KEY]: `${level} ${Date.now() - ageMs}` });

describe("the first guess", () => {
  it.each<[string, Device, MotionLevel]>([
    ["a phone with 2 GB", { memory: 2 }, "low"],
    ["a phone with 4 GB", { memory: 4 }, "low"],
    ["a phone with 8 GB", { memory: 8 }, "medium"],
    ["a phone that doesn't tell", {}, "medium"],
    ["a computer", { memory: 16, hasMouse: true }, "high"],
    ["a computer that doesn't tell", { hasMouse: true }, "high"],
    ["a computer with 4 GB", { memory: 4, hasMouse: true }, "medium"],
    ["data saver on a computer", { memory: 16, hasMouse: true, savesData: true }, "low"],
    ["data saver off", { memory: 8, savesData: false }, "medium"],
  ])("%s", (_, device, level) => {
    expect(firstLevel(device)).toBe(level);
  });

  it("takes the remembered level before anything else, for a week", () => {
    expect(firstLevel({ memory: 8, stored: remembered("low", 6 * DAY_MS) })).toBe("low");
    expect(firstLevel({ memory: 2, stored: remembered("high") })).toBe("high");
    expect(firstLevel({ memory: 8, stored: remembered("low", 8 * DAY_MS) })).toBe("medium");
  });

  it.each(["", "low", "fast 1", "low soon", "low 99999999999999", "{}"])("ignores the broken value %j", (value) => {
    expect(firstLevel({ memory: 8, stored: { [LEVEL_KEY]: value } })).toBe("medium");
  });

  it("says where the level came from", () => {
    const tab = {};
    expect(choose({}).levelFrom).toBe("guess");
    expect(choose({ stored: remembered("low") }).levelFrom).toBe("kept");
    expect(choose({ stored: remembered("low", 8 * DAY_MS) }).levelFrom).toBe("guess");
    expect(choose({ stored: remembered("low"), search: "?motion=high", tab }).levelFrom).toBe("asked");
    expect(choose({ tab }).levelFrom).toBe("asked");
  });

  it("still guesses when the storage is blocked", () => {
    expect(firstLevel({ memory: 2, stored: null })).toBe("low");
    expect(firstLevel({ hasMouse: true, stored: null })).toBe("high");
    expect(firstLevel({ memory: 8, stored: null, search: "?motion=high" })).toBe("high");
  });

  it("keeps the level asked for in the address for the whole tab", () => {
    const tab = {};
    expect(firstLevel({ memory: 8, search: "?page=2&motion=low", tab })).toBe("low");
    expect(firstLevel({ memory: 8, stored: remembered("high"), tab })).toBe("low");
    expect(firstLevel({ memory: 8, search: "?motion=fast" })).toBe("medium");
    expect(firstLevel({ memory: 8, search: "?emotion=low" })).toBe("medium");
  });
});
