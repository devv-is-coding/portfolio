import type { ReactNode } from "react";
import { MediaImage } from "@/components/media-image";

type Picture = { url: string; alt_text: string | null; width: number | null; height: number | null };

/** Tiles in rows of equal squares: the media library, a folder's pictures. */
export const TILE_GRID = "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

type MediaTileProps = {
  /** Null: the file isn't a picture. */
  image: Picture | null;
  /** The alt text; without one the tile says so, since the site needs it. */
  name: string | null;
  details: ReactNode;
};

/** A file as a square with its name under it; the inside of a `MediaDialog` button. */
export function MediaTile({ image, name, details }: MediaTileProps) {
  return (
    <>
      <span className="block aspect-square overflow-hidden rounded-panel border border-line bg-ink-raised transition-colors group-hover:border-accent">
        {image ? (
          <MediaImage
            src={image.url}
            alt=""
            width={image.width}
            height={image.height}
            sizes="(min-width: 1280px) 230px, (min-width: 640px) 30vw, 45vw"
            loading="lazy"
            className="size-full object-cover object-top"
          />
        ) : (
          <span className="flex size-full items-center justify-center font-display text-5xl text-muted">PDF</span>
        )}
      </span>
      <span className="flex flex-col">
        <span className={name ? "truncate text-sm font-semibold" : "truncate text-sm text-signal"}>{name ?? "No alt text"}</span>
        <span className="truncate text-label text-muted">{details}</span>
      </span>
    </>
  );
}

/** The same picture large, in the opened dialog. */
export function LargePicture({ image }: { image: Picture }) {
  return (
    <MediaImage
      src={image.url}
      alt={image.alt_text ?? ""}
      width={image.width}
      height={image.height}
      sizes="(min-width: 1024px) 680px, 100vw"
      loading="lazy"
      className="mx-auto h-auto max-h-[70svh] w-auto max-w-full rounded-panel bg-ink-raised object-contain"
    />
  );
}
