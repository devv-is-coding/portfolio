import type { CSSProperties } from "react";
import { MediaImage } from "@/components/media-image";
import { collageTiles } from "@/lib/collage";
import type { GalleryImage } from "@/lib/gallery";

// Pictures whose size the API doesn't know: the shape MediaImage gives them.
const UNKNOWN_RATIO = 16 / 9;
// The page's content width (Container) once the screen is wider than it.
const PAGE_WIDTH = 1216;

type CollageProps = {
  images: readonly GalleryImage[];
  /** The first pictures are on screen at once: don't load those lazily. */
  first: boolean;
};

/** A folder's pictures as a collage without holes, each one whole and never taller than the screen. */
export function Collage({ images, first }: CollageProps) {
  const ratios = images.map(({ image }) => (image.width && image.height ? image.width / image.height : UNKNOWN_RATIO));
  const narrow = collageTiles(ratios, "narrow");
  const wide = collageTiles(ratios, "wide");

  return (
    <section aria-label="Pictures" className="collage">
      {images.map(({ id, image }, index) => {
        const small = narrow[index];
        const large = wide[index];
        if (!small || !large) {
          return null;
        }
        const style = {
          "--n": small.rowLength,
          "--share": small.share,
          "--ratio": small.ratio,
          "--wide-n": large.rowLength,
          "--wide-share": large.share,
          "--wide-ratio": large.ratio,
        } as CSSProperties;
        const vw = (share: number) => `${Math.ceil(share * 100)}vw`;
        return (
          // No scroll entrance: whoever opens a folder wants its pictures at once.
          <div key={id} style={style} className="collage-tile rounded-panel bg-ink-raised">
            <MediaImage
              src={image.url}
              alt={image.alt_text ?? ""}
              width={image.width}
              height={image.height}
              sizes={`(min-width: 80rem) ${Math.ceil(large.imageShare * PAGE_WIDTH)}px, (min-width: 48rem) ${vw(large.imageShare)}, ${vw(small.imageShare)}`}
              loading={first && index < 4 ? "eager" : "lazy"}
              className="absolute inset-0 size-full object-contain"
            />
          </div>
        );
      })}
    </section>
  );
}
