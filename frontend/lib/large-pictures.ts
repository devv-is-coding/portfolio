import { getImageProps } from "next/image";
import type { LargePicture } from "@/components/site/picture-set";
import type { Media } from "@/lib/api/public";
import { imagekitLoader } from "@/lib/imagekit";

/** Pictures of the media library as the picture view takes them, in the sizes a screen can need. */
export function largePictures(name: string, files: readonly Media[]): LargePicture[] {
  return files.map((file, index) => {
    const alt = file.alt_text || `${name}, picture ${index + 1}`;
    const { props } = getImageProps({
      loader: imagekitLoader,
      src: file.url,
      alt,
      width: file.width ?? 1600,
      height: file.height ?? 900,
      sizes: "100vw",
    });
    return { src: props.src, srcSet: props.srcSet, width: file.width ?? 1600, height: file.height ?? 900, alt, href: file.url };
  });
}
