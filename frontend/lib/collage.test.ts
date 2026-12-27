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
  it("fills every row with equally tall tiles", () => {
    const mixed = [PHONE, DESKTOP, 2.5, PHONE, PHONE, DESKTOP, DESKTOP, PHONE, PHONE];
    const tiles = collageTiles(mixed);

    expect(tiles).toHaveLength(mixed.length);
    for (const row of rows(tiles)) {
      const height = (row[0]?.share ?? 0) / (row[0]?.ratio ?? 1);
      expect(row.reduce((total, tile) => total + tile.share, 0)).toBeCloseTo(1);
      for (const tile of row) {
        expect(tile.share / tile.ratio).toBeCloseTo(height);
      }
    }
  });

  it("puts upright pictures side by side and landscape ones one per row", () => {
    expect(lengths(collageTiles(pictures(8, PHONE)))).toEqual([2, 2, 2, 2]);
    expect(lengths(collageTiles(pictures(4, DESKTOP)))).toEqual([1, 1, 1, 1]);
  });

  it("doesn't leave an odd picture alone in a row of its own", () => {
    expect(lengths(collageTiles(pictures(5, PHONE))).toSorted()).toEqual([2, 3]);
  });

  it("keeps the picture's shape, with a wider tile when the row would be too tall", () => {
    expect(collageTiles([2])).toEqual([{ rowLength: 1, share: 1, ratio: 2, imageShare: 1 }]);

    const [alone] = collageTiles([PHONE]);
    expect(alone?.ratio).toBeCloseTo(0.6);
    expect(alone?.imageShare).toBeCloseTo(PHONE / 0.6);
  });

  it("leaves nothing too narrow for a finger", () => {
    const tiles = collageTiles([DESKTOP, 0.16, DESKTOP, 6, PHONE]);
    const width = 304;
    for (const tile of tiles) {
      expect(Math.min(tile.share * width, (tile.share * width) / tile.ratio)).toBeGreaterThanOrEqual(44);
    }
  });

  it("has no tiles without pictures", () => {
    expect(collageTiles([])).toEqual([]);
  });
});
