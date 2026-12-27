/*
 * A gap-free collage for phones: pictures in rows, in their order, every row as wide as the
 * page and all the pictures of a row equally tall. Nothing is cropped. Larger screens fill the
 * whole screen instead (lib/mosaic.ts).
 */

// The part of a square as wide as the page that a picture should cover.
const AREA = 0.5;
// The least width ÷ height of a row. One or two phone pictures alone would fill the row only by
// growing taller than the screen: their tiles get wider than the pictures instead.
const LEAST_RATIO = 0.6;
// The least part of the page's width for a tile's short side: 44 px on the smallest phone.
const LEAST_SIDE = 0.146;
const TOO_NARROW = 1000;

export type CollageTile = {
  /** Pictures in this tile's row, for the gutters between them. */
  rowLength: number;
  /** The tile's part of the row's width, 0-1. */
  share: number;
  /** The tile's width ÷ height. */
  ratio: number;
  /** The picture's part of the row's width: less than the tile's when the tile is wider. */
  imageShare: number;
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** How far a row's pictures are from the area they should cover (0: spot on). */
function rowCost(row: readonly number[]): number {
  const total = sum(row);
  const isTooNarrow = row.length > 1 && Math.min(...row, 1) / total < LEAST_SIDE;
  return sum(row.map((ratio) => Math.log(ratio / total ** 2 / AREA) ** 2)) + (isTooNarrow ? TOO_NARROW : 0);
}

/**
 * Splits the pictures (each its width ÷ height) into the rows that together come closest to
 * the area each one should cover, so upright and landscape pictures look equally large.
 */
function splitIntoRows(ratios: readonly number[]): number[][] {
  // best[n]: the best rows for the first n pictures.
  const best: { cost: number; rows: number[][] }[] = [{ cost: 0, rows: [] }];
  for (let end = 1; end <= ratios.length; end++) {
    const options = best.map(({ cost, rows }, start) => {
      const row = ratios.slice(start, end);
      return { cost: cost + rowCost(row), rows: [...rows, row] };
    });
    best.push(options.reduce((a, b) => (b.cost < a.cost ? b : a)));
  }
  return best[ratios.length]?.rows ?? [];
}

/** One tile per picture (given as width ÷ height), in order. */
export function collageTiles(ratios: readonly number[]): CollageTile[] {
  return splitIntoRows(ratios).flatMap((row) => {
    const total = sum(row);
    const widen = Math.max(1, LEAST_RATIO / total);
    return row.map((ratio) => ({
      rowLength: row.length,
      share: ratio / total,
      ratio: ratio * widen,
      imageShare: ratio / total / widen,
    }));
  });
}
