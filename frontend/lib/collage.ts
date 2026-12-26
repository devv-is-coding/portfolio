/*
 * A gap-free collage: pictures in rows, in their order, every row as wide as the page and all
 * the pictures of a row equally tall. Nothing is cropped. The rows are worked out on the
 * server, once for phones and once for wider screens; CSS picks (`.collage` in globals.css).
 */

type RowShape = {
  /** The part of a square as wide as the page that a picture should cover. */
  area: number;
  /**
   * The least width ÷ height of a row. One or two phone pictures alone would fill the row only
   * by growing taller than the screen: their tiles get wider than the pictures instead.
   */
  minRatio: number;
};

const ROW_SHAPES = {
  narrow: { area: 0.5, minRatio: 0.6 },
  wide: { area: 0.14, minRatio: 1.6 },
} satisfies Record<string, RowShape>;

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
function rowCost(row: readonly number[], area: number): number {
  const total = sum(row);
  return sum(row.map((ratio) => Math.log(ratio / total ** 2 / area) ** 2));
}

/**
 * Splits the pictures (each its width ÷ height) into the rows that together come closest to
 * the area each one should cover, so phone and desktop pictures look equally large.
 */
function splitIntoRows(ratios: readonly number[], area: number): number[][] {
  // best[n]: the best rows for the first n pictures.
  const best: { cost: number; rows: number[][] }[] = [{ cost: 0, rows: [] }];
  for (let end = 1; end <= ratios.length; end++) {
    const options = best.map(({ cost, rows }, start) => {
      const row = ratios.slice(start, end);
      return { cost: cost + rowCost(row, area), rows: [...rows, row] };
    });
    best.push(options.reduce((a, b) => (b.cost < a.cost ? b : a)));
  }
  return best[ratios.length]?.rows ?? [];
}

/** One tile per picture (given as width ÷ height), in order. */
export function collageTiles(ratios: readonly number[], screen: keyof typeof ROW_SHAPES): CollageTile[] {
  const { area, minRatio } = ROW_SHAPES[screen];
  return splitIntoRows(ratios, area).flatMap((row) => {
    const total = sum(row);
    const widen = Math.max(1, minRatio / total);
    return row.map((ratio) => ({
      rowLength: row.length,
      share: ratio / total,
      ratio: ratio * widen,
      imageShare: ratio / total / widen,
    }));
  });
}
