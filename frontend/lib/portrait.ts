import w1080 from "@/public/images/portrait-shadow-1080.avif";
import w1242 from "@/public/images/portrait-shadow-1242.avif";
import w384 from "@/public/images/portrait-shadow-384.avif";
import w640 from "@/public/images/portrait-shadow-640.avif";
import w828 from "@/public/images/portrait-shadow-828.avif";
import original from "@/public/images/portrait-shadow.webp";
import { SITE } from "./site";

// Next.js reads a wrong width from AVIF files, so it stands here.
const AVIF_FILES = [
  [384, w384],
  [640, w640],
  [828, w828],
  [1080, w1080],
  [1242, w1242],
] as const;

/**
 * The portrait, for EagerImage. Its sizes are ready-made files: Vercel's free plan resizes only
 * so many pictures a month and then answers 402, which left phones without the portrait. A new
 * photo needs all five again (sharp, AVIF, quality 50). Old browsers without AVIF get the WebP.
 */
export const PORTRAIT = {
  src: original.src,
  width: original.width,
  height: original.height,
  alt: `Portrait of ${SITE.name} in a graduation gown`,
  avif: AVIF_FILES.map(([width, { src }]) => `${src} ${width}w`).join(", "),
};
