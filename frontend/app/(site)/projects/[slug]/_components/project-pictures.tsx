import type { CSSProperties } from "react";
import { PictureSet } from "@/components/site/picture-set";
import { FolderShot, MoreShot, PictureShot } from "@/components/site/shots";
import type { ProjectDetail } from "@/lib/api/public";
import { everythingInside, galleryHref, pagePictures } from "@/lib/gallery";
import { largePictures } from "@/lib/large-pictures";
import { isUpright } from "@/lib/projects";
import styles from "./project.module.css";

const LARGE_SIZES = "(max-width: 640px) 90vw, (orientation: portrait) 60vw, 42vw";
const SMALL_SIZES = "(max-width: 640px) 45vw, (orientation: portrait) 15vw, 11vw";
// For a picture whose size isn't known.
const USUAL_SHAPE = 1.6;

/** A large picture and up to four small boxes under it: folders, pictures, and the way to all. */
export function ProjectPictures({ project, name }: { project: ProjectDetail; name: string }) {
  const { lead, folders, pictures, set, total, more } = pagePictures(project);
  if (!lead) {
    return null;
  }
  const shape = lead.width && lead.height ? lead.width / lead.height : USUAL_SHAPE;
  const hasSmall = folders.length + pictures.length > 0 || more;
  return (
    <PictureSet name={name} pictures={largePictures(name, set)}>
      <div className={styles.pictures} style={{ "--shape": shape.toFixed(3) } as CSSProperties}>
        <div className={styles.set}>
          <PictureShot picture={lead} name={name} index={0} sizes={LARGE_SIZES} isFirst className={isUpright(lead) ? styles.whole : styles.large} />
          {hasSmall && (
            <div className={styles.few}>
              {folders.map((folder) => (
                <FolderShot
                  key={folder.id}
                  href={galleryHref(project.slug, folder.id)}
                  name={folder.name}
                  count={everythingInside(project, folder.id).images.length}
                  cover={folder.cover}
                  sizes={SMALL_SIZES}
                />
              ))}
              {pictures.map((picture, index) => (
                <PictureShot key={picture.url} picture={picture} name={name} index={index + 1} sizes={SMALL_SIZES} />
              ))}
              {more && (
                <MoreShot href={galleryHref(project.slug, null)}>
                  <b>All {total}</b>
                  pictures
                </MoreShot>
              )}
            </div>
          )}
        </div>
      </div>
    </PictureSet>
  );
}
