import { describe, expect, it } from "vitest";
import { type CollageTile, collageTiles } from "@/lib/collage";

const PHONE = 0.46;
const DESKTOP = 1.6;

/** The tiles grouped back into their rows. */
function rows(tiles: readonly CollageTile[]): CollageTile[][] {
  const [first] = tiles;
  return first ? [tiles.slice(0, first.rowLength), ...rows(tiles.slice(first.rowLength))] : [];
}
const lengths = (tiles: readonly CollageTile[]) => rows(tiles).map((row) => row.length);
const pictures = (count: number, ratio: number) => Array.from({ length: count }, () => ratio);

describe("collageTiles", () => {
  const mixed = [PHONE, DESKTOP, 2.5, PHONE, PHONE, DESKTOP, DESKTOP, PHONE, PHONE];

  it.each(["narrow", "wide"] as const)("fills every row with equally tall tiles (%s)", (screen) => {
    const tiles = collageTiles(mixed, screen);

    expect(tiles).toHaveLength(mixed.length);
    for (const row of rows(tiles)) {
      const height = (row[0]?.share ?? 0) / (row[0]?.ratio ?? 1);
      expect(row.reduce((total, tile) => total + tile.share, 0)).toBeCloseTo(1);
      for (const tile of row) {
        expect(tile.share / tile.ratio).toBeCloseTo(height);
      }
    }
  });

  it("puts phone pictures side by side", () => {
    expect(lengths(collageTiles(pictures(8, PHONE), "narrow"))).toEqual([2, 2, 2, 2]);
    expect(lengths(collageTiles(pictures(8, PHONE), "wide"))).toEqual([4, 4]);
  });

  it("puts desktop pictures one per row on phones, in pairs on wider screens", () => {
    expect(lengths(collageTiles(pictures(4, DESKTOP), "narrow"))).toEqual([1, 1, 1, 1]);
    expect(lengths(collageTiles(pictures(4, DESKTOP), "wide"))).toEqual([2, 2]);
  });

  it("doesn't leave an odd picture alone in a row of its own", () => {
    expect(lengths(collageTiles(pictures(13, DESKTOP), "wide")).toSorted()).toEqual([2, 2, 2, 2, 2, 3]);
    expect(lengths(collageTiles(pictures(5, PHONE), "wide"))).toEqual([5]);
  });

  it("keeps the picture's shape, with a wider tile when the row would be too tall", () => {
    expect(collageTiles([2], "wide")).toEqual([{ rowLength: 1, share: 1, ratio: 2, imageShare: 1 }]);

    const [alone] = collageTiles([PHONE], "wide");
    expect(alone?.ratio).toBeCloseTo(1.6);
    expect(alone?.imageShare).toBeCloseTo(PHONE / 1.6);
  });

  it("has no tiles without pictures", () => {
    expect(collageTiles([], "wide")).toEqual([]);
  });
});
