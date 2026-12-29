import Link from "next/link";
import type { ReactNode } from "react";
import { MediaImage } from "@/components/media-image";
import { CoverLink, Tile } from "@/components/site/tile";
import { cn } from "@/lib/cn";
import { getPosts, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { formatDate } from "@/lib/format";
import styles from "./board.module.css";

const POSTS = 2;

/** The two newest posts. Nothing without posts: the boxes beside it share the room. */
export async function WritingBox() {
  await readAtRequestTimeWithoutApi();
  const { items } = await getPosts({ size: POSTS });
  if (items.length === 0) {
    return null;
  }
  return (
    <WritingTile data-settle>
      <ul className={styles.posts} data-count={items.length}>
        {items.map((post) => (
          <li key={post.id}>
            <Link href={`/blog/${post.slug}`} prefetch>
              {post.cover && (
                <span data-clips data-zoom className={styles.cover}>
                  <MediaImage src={post.cover.url} alt="" width={post.cover.width} height={post.cover.height} sizes="(max-width: 640px) 120px, 12vw" loading="lazy" />
                </span>
              )}
              <span className={styles.words}>
                <b className={styles.title}>{post.title}</b>
                {post.published_at && (
                  <time dateTime={post.published_at} className={styles.date}>
                    {formatDate(post.published_at)}
                  </time>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </WritingTile>
  );
}

/** `data-settle`: it slides into place with the others (globals.css). Not while it waits. */
type BoxProps = { "data-settle"?: boolean; children?: ReactNode };

/** The box itself: empty while the posts load, or with a message in it. */
export function WritingTile({ children, ...props }: BoxProps) {
  return (
    <Tile className={cn(styles.box, styles.writing)} {...props}>
      <h2>
        <CoverLink href="/blog">Writing</CoverLink>
      </h2>
      {children}
    </Tile>
  );
}
