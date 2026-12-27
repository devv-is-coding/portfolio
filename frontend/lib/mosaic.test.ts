import { describe, expect, it } from "vitest";
import { arrangeMosaic, FOLDER_SHAPES, type MosaicPlace, type MosaicTile } from "@/lib/mosaic";

const pictures = (...ratios: number[]): MosaicTile[] => ratios.map((ratio) => ({ ratio }));
const folder: MosaicTile = { ratio: 1.5, shapes: FOLDER_SHAPES };
const SETS = {
  screens: pictures(...Array<number>(13).fill(1.6)),
  phones: pictures(...Array<number>(8).fill(0.45)),
  mixed: pictures(1.6, 0.46, 1.6, 0.46, 0.46, 1.78, 1.6, 0.46, 1.33, 1.6, 0.46),
  many: pictures(1.6, 1.6, 0.46, 1.78, 0.46, 1.6, 0.75, 1.6, 0.46, 1.33, 1.6, 0.46, 0.46, 1.78, 1.6),
  odd: pictures(1.6, 0.16, 1.6, 1.6),
  wide: pictures(1.6, 6, 1.6, 1.6),
  folders: [folder, folder, ...pictures(0.42)],
  "a strip": pictures(1.6, 6, 0.16),
  "only folders": Array<MosaicTile>(15).fill(folder),
};
const LEAST_FILLED: Record<keyof typeof SETS, number> = { screens: 0.88, phones: 0.88, mixed: 0.88, many: 0.88, odd: 0.8, wide: 0.8, folders: 0.95, "a strip": 0.5, "only folders": 0.93 };
// A computer, a tablet held sideways and one held upright.
const BOXES = [
  { width: 1513, height: 568, gap: 9 },
  { width: 1010, height: 640, gap: 8 },
  { width: 754, height: 870, gap: 7 },
];

const areaOf = (places: readonly MosaicPlace[]) => places.reduce((sum, { width, height }) => sum + width * height, 0);
const overlap = (a: MosaicPlace, b: MosaicPlace) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.01 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.01;

describe("arrangeMosaic", () => {
  const cases = Object.entries(SETS).flatMap(([name, tiles]) => BOXES.map((box) => ({ name: name as keyof typeof SETS, tiles, box, size: `${box.width}x${box.height}` })));

  it.each(cases)("fills $size with $name", ({ name, tiles, box }) => {
    const places = arrangeMosaic(tiles, box.width, box.height, box.gap);

    expect(places).toHaveLength(tiles.length);
    places.forEach((place, index) => {
      expect(Math.min(place.x, place.y)).toBeGreaterThanOrEqual(-0.01);
      expect(place.x + place.width).toBeLessThanOrEqual(box.width + 0.01);
      expect(place.y + place.height).toBeLessThanOrEqual(box.height + 0.01);
      expect(Math.min(place.width, place.height)).toBeGreaterThanOrEqual(44);
      expect(places.slice(index + 1).some((other) => overlap(place, other))).toBe(false);
      const tile = tiles[index];
      if (!tile?.shapes) {
        expect(Math.abs(place.width / place.height / (tile?.ratio ?? 0) - 1)).toBeLessThan(0.06);
      }
    });
    expect(areaOf(places) / (box.width * box.height)).toBeGreaterThan(LEAST_FILLED[name]);
  });

  it.each(BOXES)("gives a strip a tile with room when its own shape has none ($width px wide)", ({ width, height, gap }) => {
    const places = arrangeMosaic(pictures(1 / 6, 6), width, height, gap);

    expect(places).toHaveLength(2);
    for (const place of places) {
      expect(Math.min(place.width, place.height)).toBeGreaterThanOrEqual(44);
    }
  });

  it("keeps a few pictures whole and in the middle, with room beside them", () => {
    const places = arrangeMosaic(pictures(1.47, 1.47, 1.47), 1513, 568, 9);
    const left = Math.min(...places.map(({ x }) => x));
    const right = 1513 - Math.max(...places.map(({ x, width }) => x + width));

    expect(left).toBeCloseTo(right, 1);
    expect(areaOf(places) / (1513 * 568)).toBeGreaterThan(0.7);
    expect(areaOf(places) / (1513 * 568)).toBeLessThan(0.88);
  });

  it("makes one picture as large as fits", () => {
    const [place] = arrangeMosaic(pictures(1.6), 1000, 500, 8);
    expect([place?.x, place?.y, place?.width, place?.height].map(Math.round as (value?: number) => number)).toEqual([100, 0, 800, 500]);

    const [upright] = arrangeMosaic(pictures(0.5), 300, 900, 8);
    expect([upright?.x, upright?.y, upright?.width, upright?.height].map(Math.round as (value?: number) => number)).toEqual([0, 150, 300, 600]);
  });

  it("has no places without tiles or without room", () => {
    expect(arrangeMosaic([], 1000, 500, 8)).toEqual([]);
    expect(arrangeMosaic(pictures(1.6), 0, 0, 8)).toEqual([]);
  });

  it("arranges a full page quickly", () => {
    const times = [1, 2, 3].map(() => {
      const start = performance.now();
      arrangeMosaic(SETS.many, 1513, 568, 9);
      return performance.now() - start;
    });
    expect(Math.min(...times)).toBeLessThan(200);
  });
});
