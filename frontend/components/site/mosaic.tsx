"use client";

import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CollageTile } from "@/lib/collage";
import { arrangeMosaic, type MosaicPlace, type MosaicTile } from "@/lib/mosaic";
import { PHONE_QUERY } from "@/lib/screen";
import styles from "./mosaic.module.css";

/** `row`: its place in the rows for phones. */
export type MosaicItem = MosaicTile & { key: string; row: CollageTile; content: ReactNode };

/**
 * A collage that fills its box: whole pictures, no gaps. The browser works out the places, for
 * only there the box's size is known; until then the tiles are invisible. On phones, and for
 * visitors whose browser runs no scripts, they stand in rows worked out on the server.
 */
export function Mosaic({ items }: { items: readonly MosaicItem[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<readonly MosaicPlace[]>([]);

  // The observer calls the latest version of this.
  const arrange = useRef(() => {});
  useLayoutEffect(() => {
    arrange.current = () => {
      const element = box.current;
      if (element && element.clientWidth > 0 && !matchMedia(PHONE_QUERY).matches) {
        const gap = parseFloat(getComputedStyle(element).columnGap) || 0;
        setPlaces(arrangeMosaic(items, element.clientWidth, element.clientHeight, gap));
      }
    };
    arrange.current();
  }, [items]);
  useEffect(() => {
    const size = new ResizeObserver(() => arrange.current());
    if (box.current) {
      size.observe(box.current);
    }
    return () => size.disconnect();
  }, []);

  const isPlaced = places.length === items.length;
  return (
    <div ref={box} data-mosaic data-placed={isPlaced || undefined} className={styles.mosaic}>
      {items.map(({ key, row, content }, index) => (
        <div key={key} className={styles.tile} style={{ ...rowStyle(row), ...placeStyle(places[index]) }}>
          {content}
        </div>
      ))}
    </div>
  );
}

function rowStyle({ rowLength, share, ratio }: CollageTile) {
  return { "--n": rowLength, "--share": share, "--ratio": ratio } as CSSProperties;
}

function placeStyle(place: MosaicPlace | undefined) {
  return place && ({ "--x": `${place.x}px`, "--y": `${place.y}px`, "--w": `${place.width}px`, "--h": `${place.height}px` } as CSSProperties);
}
