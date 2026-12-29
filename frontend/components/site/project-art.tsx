import { MediaImage } from "@/components/media-image";
import type { Media } from "@/lib/api/public";
import { isUpright } from "@/lib/projects";
import styles from "./project-art.module.css";

type ProjectArtProps = {
  pictures: readonly Media[];
  /** Shown in large letters when there is no picture. */
  skills: readonly string[];
  sizes: string;
};

/**
 * A project's pictures on its box: phone screens side by side, or one landscape picture from
 * its top left corner, larger than the box, so its text can be read. Decoration: the box says
 * the project's name. Its measures are parts of the box around it (a size container).
 */
export function ProjectArt({ pictures, skills, sizes }: ProjectArtProps) {
  const landscape = pictures.find((picture) => !isUpright(picture));
  const shown = landscape ? [landscape] : pictures;
  return (
    <span data-clips data-rise aria-hidden="true" className={styles.art} data-shape={landscape ? "landscape" : "upright"} data-count={shown.length}>
      {shown.map((picture, index) => (
        // The same picture may be there twice.
        <MediaImage key={index} src={picture.url} alt="" width={picture.width} height={picture.height} sizes={sizes} loading="lazy" />
      ))}
      {shown.length === 0 && <span className={styles.words}>{skills.join(" ")}</span>}
    </span>
  );
}
