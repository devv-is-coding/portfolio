import Link from "next/link";
import { MediaImage } from "@/components/media-image";
import { SharedBox } from "@/components/site/shared-box";
import type { PostSummary } from "@/lib/api/public";
import { formatDate } from "@/lib/format";
import styles from "./writing.module.css";

type PostCardProps = {
  post: PostSummary;
  hasExcerpt: boolean;
  sizes: string;
  /** The largest thing on a phone's screen when the page opens: it loads before all others. */
  isFirst: boolean;
};

/** A post in the list: cover, title, how it starts, and when it was written. */
export function PostCard({ post, hasExcerpt, sizes, isFirst }: PostCardProps) {
  const { cover } = post;
  return (
    <SharedBox name={`post-${post.id}`}>
      <Link href={`/blog/${post.slug}`} prefetch data-settle className={styles.post}>
        <span data-clips data-zoom className={styles.cover}>
          {cover && (
            <MediaImage
              src={cover.url}
              alt=""
              width={cover.width}
              height={cover.height}
              sizes={sizes}
              loading={isFirst ? "eager" : "lazy"}
              fetchPriority={isFirst ? "high" : undefined}
            />
          )}
        </span>
        <span className={styles.label}>
          <h2>{post.title}</h2>
          {hasExcerpt && post.excerpt && <span className={styles.excerpt}>{post.excerpt}</span>}
          <span className={styles.when}>
            {post.published_at && <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>}
            {post.category && (
              <>
                {post.published_at && ", "}
                {post.category.name}
              </>
            )}
          </span>
        </span>
      </Link>
    </SharedBox>
  );
}
