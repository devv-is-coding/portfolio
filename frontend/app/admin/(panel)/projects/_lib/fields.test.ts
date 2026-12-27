import { describe, expect, it } from "vitest";
import { parseFields } from "@/lib/admin/fields";
import { imageFields, PROJECT_FIELDS } from "./fields";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

describe("the project's box", () => {
  it("sends its texts and colour, empty ones as null", () => {
    const filled = form({ title: "A", short_title: "", tagline: " Travel app ", color: "#11394a" });
    expect(parseFields(PROJECT_FIELDS, filled)).toMatchObject({
      short_title: null,
      tagline: "Travel app",
      color: "#11394a",
    });
    expect(parseFields(PROJECT_FIELDS, form({ title: "A", color: "" }))).toMatchObject({ color: null });
  });

  it("ticks and unticks a picture", () => {
    expect(parseFields(imageFields(), form({ on_box: "on" }))).toMatchObject({ on_box: true });
    expect(parseFields(imageFields(), form({}))).toMatchObject({ on_box: false });
  });
});
