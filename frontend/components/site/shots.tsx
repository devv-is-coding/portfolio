import Link from "next/link";
import type { ReactNode } from "react";
import { MediaImage } from "@/components/media-image";
import { cn } from "@/lib/cn";
import type { Media } from "@/lib/api/public";
import { hasStripShape } from "@/lib/mosaic";
import styles from "./shots.module.css";

/** Size not known, or a strip: its tile can have another shape than the picture. */
const isWithoutOwnTile = ({ width, height }: Media) => !width || !height || hasStripShape(width / height);

type ShotProps = { sizes: string; className?: string; isFirst?: boolean };

/** A picture that opens large inside a PictureSet. Without JavaScript the link opens the file. */
export function PictureShot({
  picture,
  name,
  index,
  sizes,
  className,
  isFirst = false,
}: ShotProps & {
  picture: Media;
  /** Whose picture it is. */
  name: string;
  /** Its place in the set, from 0. */
  index: number;
}) {
  return (
    <a
      href={picture.url}
      data-picture={index}
      data-whole={isWithoutOwnTile(picture) || undefined}
      aria-label={`${name}, picture ${index + 1}: open it large`}
      className={cn(styles.shot, className)}
    >
      <MediaImage
        src={picture.url}
        alt={picture.alt_text ?? ""}
        width={picture.width}
        height={picture.height}
        sizes={sizes}
        loading={isFirst ? "eager" : "lazy"}
        fetchPriority={isFirst ? "high" : undefined}
      />
    </a>
  );
}

/** A folder of the gallery: its cover, its name and how much is in it. */
export function FolderShot({ href, name, count, cover, sizes, className }: ShotProps & { href: string; name: string; count: number; cover: Media }) {
  return (
    <Link href={href} prefetch data-folder className={cn(styles.shot, styles.folder, className)}>
      <MediaImage src={cover.url} alt="" width={cover.width} height={cover.height} sizes={sizes} loading="lazy" />
      <span className={styles.caption}>
        <b>{name}</b> {count}
        <span className="sr-only"> {count === 1 ? "picture" : "pictures"}</span>
      </span>
    </Link>
  );
}

/** The way to everything else. */
export function MoreShot({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} prefetch className={cn(styles.shot, styles.more)}>
      {children}
    </Link>
  );
}
