/*
 * A collage without gaps that fills a box: every picture keeps its shape and its place in the
 * order. The box is cut in two again and again, side by side or one above the other; of all
 * the ways to do that, this takes the one that fills the box and shows the pictures about
 * equally large.
 */

/** `ratio` is width ÷ height. A folder's cover may be cropped: it takes any of its `shapes`. */
export type MosaicTile = { ratio: number; shapes?: readonly number[] };
export type MosaicPlace = { x: number; y: number; width: number; height: number };

export const FOLDER_SHAPES = [1, 1.15, 1.3, 1.5, 1.75, 2] as const;
// With many folders every further shape costs a lot of time and changes little.
const FEW_SHAPES = [1.15, 1.5, 2] as const;
const MANY_FOLDERS = 8;

/**
 * A part of the collage. How wide it is follows from how high it is: `slope * height + offset`.
 * That way the gaps are counted in, and no picture has to be cut.
 */
type Part = { slope: number; offset: number; cost: number } & ({ tile: number } | { first: Part; second: Part; isBeside: boolean });

// Parts thinner than this never fill a box well.
const THINNEST = 0.1;
const WIDEST = 16;
// Parts this close in shape count as the same: only the better one is kept.
const SAME_SHAPE = 0.06;
// What a wrong shape of the whole costs, against pictures of different sizes.
const FILLS_THE_BOX = 420;
// A tile needs room for a finger, in px.
const LEAST_SIDE = 44;
// Beyond these shapes a picture is a strip.
const THIN = 0.28;
const LONG = 3.6;
// A collage further than this from the box's shape keeps its own.
const NEARLY = 0.05;

const widthOf = ({ slope, offset }: Part, height: number) => slope * height + offset;
const heightOf = ({ slope, offset }: Part, width: number) => (width - offset) / slope;

/** Every way to put two neighbouring groups together, with the cost of giving one too much room. */
function eachJoined(first: readonly Part[], second: readonly Part[], counts: readonly [number, number], gap: number, take: (part: Part) => void) {
  const fair = counts[0] / (counts[0] + counts[1]);
  for (const one of first) {
    for (const other of second) {
      for (const isBeside of [true, false]) {
        const slope = isBeside ? one.slope + other.slope : 1 / (1 / one.slope + 1 / other.slope);
        if (slope < THINNEST || slope > WIDEST) {
          continue;
        }
        const offset = isBeside ? one.offset + other.offset + gap : slope * (one.offset / one.slope + other.offset / other.slope - gap);
        const share = (isBeside ? one.slope : other.slope) / (one.slope + other.slope);
        const uneven = counts[0] * Math.log(share / fair) ** 2 + counts[1] * Math.log((1 - share) / (1 - fair)) ** 2;
        take({ slope, offset, cost: one.cost + other.cost + uneven, first: one, second: other, isBeside });
      }
    }
  }
}

/** Calls `take` with every good way to arrange all the tiles. */
function eachWay(tiles: readonly MosaicTile[], gap: number, take: (part: Part) => void) {
  const solved = new Map<string, Part[]>();

  /** The good arrangements of the tiles from `start` up to `end`, one per shape. */
  function solve(start: number, end: number): Part[] {
    const key = `${start}-${end}`;
    const known = solved.get(key);
    if (known) {
      return known;
    }
    const tile = tiles[start];
    let parts: Part[];
    if (end - start === 1) {
      parts = (tile?.shapes ?? [tile?.ratio ?? 1]).map((ratio) => ({ slope: ratio, offset: 0, cost: 0, tile: start }));
    } else {
      const byShape = new Map<number, Part>();
      split(start, end, (part) => {
        const shape = Math.round(Math.log(part.slope) / SAME_SHAPE);
        const other = byShape.get(shape);
        if (!other || part.cost < other.cost) {
          byShape.set(shape, part);
        }
      });
      parts = [...byShape.values()];
    }
    solved.set(key, parts);
    return parts;
  }

  function split(start: number, end: number, takeEach: (part: Part) => void) {
    for (let middle = start + 1; middle < end; middle++) {
      eachJoined(solve(start, middle), solve(middle, end), [middle - start, end - middle], gap, takeEach);
    }
  }

  if (tiles.length === 1) {
    solve(0, 1).forEach(take);
  } else {
    split(0, tiles.length, take);
  }
}

/** The best way to fill a box of this size; `isGood` can turn ways down. */
function bestWay(tiles: readonly MosaicTile[], width: number, height: number, gap: number, isGood?: (part: Part) => boolean): Part | null {
  let best: Part | null = null;
  let lowest = Infinity;
  eachWay(tiles, gap, (part) => {
    const natural = widthOf(part, height);
    const cost = natural > 0 ? part.cost + FILLS_THE_BOX * Math.log(natural / width) ** 2 : Infinity;
    if (cost < lowest && (!isGood || isGood(part))) {
      lowest = cost;
      best = part;
    }
  });
  return best;
}

/** Cuts a place into its part's tiles. */
function cutUp(part: Part, place: MosaicPlace, gap: number, places: MosaicPlace[]) {
  if ("tile" in part) {
    places[part.tile] = place;
    return;
  }
  const { first, second, isBeside } = part;
  const { x, y, width, height } = place;
  if (isBeside) {
    const [one, other] = [widthOf(first, height), widthOf(second, height)];
    const left = ((width - gap) * one) / (one + other);
    cutUp(first, { x, y, width: left, height }, gap, places);
    cutUp(second, { x: x + left + gap, y, width: width - gap - left, height }, gap, places);
  } else {
    const [one, other] = [heightOf(first, width), heightOf(second, width)];
    const top = ((height - gap) * one) / (one + other);
    cutUp(first, { x, y, width, height: top }, gap, places);
    cutUp(second, { x, y: y + top + gap, width, height: height - gap - top }, gap, places);
  }
}

/** The places this way gives in the box. Too few pictures to fill it: whole and centred. */
function placesFor(part: Part, width: number, height: number, gap: number): MosaicPlace[] {
  const natural = widthOf(part, height);
  const off = Math.log(natural / width);
  const whole = { width: off < -NEARLY ? natural : width, height: off > NEARLY ? heightOf(part, width) : height };
  const places: MosaicPlace[] = [];
  cutUp(part, { x: (width - whole.width) / 2, y: (height - whole.height) / 2, ...whole }, gap, places);
  return places;
}

/** Such a picture can get a tile less extreme than itself: it has to be shown whole inside. */
export const hasStripShape = (ratio: number) => ratio < THIN || ratio > LONG;

const hasRoom = (places: readonly MosaicPlace[]) => places.every((place) => Math.min(place.width, place.height) >= LEAST_SIDE);

/** A place in the box for every tile, in order. */
export function arrangeMosaic(tiles: readonly MosaicTile[], width: number, height: number, gap: number): MosaicPlace[] {
  if (tiles.length === 0 || width <= 0 || height <= 0) {
    return [];
  }
  const hasManyFolders = tiles.filter(({ shapes }) => shapes).length > MANY_FOLDERS;
  const shaped = hasManyFolders ? tiles.map((tile) => (tile.shapes ? { ...tile, shapes: FEW_SHAPES } : tile)) : tiles;
  const best = bestWay(shaped, width, height, gap);
  if (!best) {
    return [];
  }
  const places = placesFor(best, width, height, gap);
  if (hasRoom(places)) {
    return places;
  }
  // Rare: a very long or very thin picture would become a mere strip.
  const roomier = bestWay(shaped, width, height, gap, (part) => hasRoom(placesFor(part, width, height, gap)));
  if (roomier) {
    return placesFor(roomier, width, height, gap);
  }
  const isStrip = tiles.some(({ ratio }) => hasStripShape(ratio));
  return isStrip ? arrangeMosaic(tiles.map((tile) => ({ ...tile, ratio: Math.min(Math.max(tile.ratio, THIN), LONG) })), width, height, gap) : places;
}
