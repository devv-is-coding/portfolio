import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { Markdown, Prose } from "@/components/markdown";
import { MediaImage } from "@/components/media-image";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { PageTurner } from "@/components/site/page-turner";
import pageStyles from "@/components/site/page.module.css";
import { SharedBox } from "@/components/site/shared-box";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import { getPost, getPostIndex, type PostDetail } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/metadata";
import { nextPost } from "@/lib/posts";
import { listHref } from "@/lib/search-params";
import { postStructuredData } from "@/lib/structured-data";
import styles from "../_components/writing.module.css";

// Longer titles than this are set a size smaller.
const LONG_TITLE = 80;

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) {
    return { title: "Post not found" };
  }
  return pageMetadata({
    path: `/blog/${post.slug}`,
    title: post.title,
    description: post.excerpt,
    image: post.cover,
    article: { publishedTime: post.published_at ?? undefined },
  });
}

/** Not prerendered per slug: the first visit renders and caches it (no API needed at build). */
export default function PostPage({ params }: PageProps<"/blog/[slug]">) {
  return (
    <PageFrame className={cn(pageStyles.page, styles.page)}>
      <LevelUp to="/blog" />
      <Suspense fallback={<PostWaiting />}>
        <Post params={params} />
      </Suspense>
    </PageFrame>
  );
}

async function Post({ params }: Pick<PageProps<"/blog/[slug]">, "params">) {
  const post = await getPost((await params).slug);
  if (!post) {
    notFound();
  }
  return (
    <>
      <JsonLd nodes={postStructuredData(post)} />
      <AboutPost post={post} next={nextPost(await getPostIndex(), post.slug)} />
      <Tile as="article" tone="paper" className={pageStyles.box} aria-label={post.title}>
        <PageTurner id={`post-${post.id}`} label={post.title} columns={2} reserve>
          {post.excerpt && (
            <Prose className={styles.opening}>
              <p>{post.excerpt}</p>
            </Prose>
          )}
          <Markdown>{post.content}</Markdown>
          {post.tags.length > 0 && (
            <Prose>
              <p>
                More about{" "}
                {post.tags.map((tag, index) => (
                  <span key={tag.id}>
                    {index > 0 && ", "}
                    <Link href={listHref("/blog", { tag: tag.slug })}>{tag.name}</Link>
                  </span>
                ))}
              </p>
            </Prose>
          )}
        </PageTurner>
      </Tile>
    </>
  );
}

/** Cover, title and date, and the ways on. */
function AboutPost({ post, next }: { post: PostDetail; next: { slug: string; title: string } | null }) {
  const { cover, category } = post;
  return (
    <SharedBox name={`post-${post.id}`}>
      <Tile className={styles.about}>
        {cover && (
          <span data-clips className={styles.cover}>
            <MediaImage
              src={cover.url}
              alt={cover.alt_text ?? ""}
              width={cover.width}
              height={cover.height}
              sizes="(max-width: 640px) 94vw, (orientation: portrait) 42vw, 32vw"
              fetchPriority="high"
              loading="eager"
            />
          </span>
        )}
        <div>
          <h1 data-long={post.title.length > LONG_TITLE || undefined}>{post.title}</h1>
          <p className={styles.date}>
            {post.published_at && <time dateTime={post.published_at}>{formatDate(post.published_at)}</time>}
            {post.published_at && category && ", "}
            {category && <Link href={listHref("/blog", { category: category.slug })}>{category.name}</Link>}
          </p>
        </div>
        <nav aria-label="Other posts">
          <SiteButton href="/blog" tone="cream">
            All posts
          </SiteButton>
          {next && (
            <Link href={`/blog/${next.slug}`} prefetch className={styles.next}>
              <span>Next</span>
              <b>{next.title}</b>
            </Link>
          )}
        </nav>
      </Tile>
    </SharedBox>
  );
}

/** The page's boxes, empty. */
function PostWaiting() {
  return (
    <>
      <Tile className={styles.about} />
      <Tile tone="paper" />
    </>
  );
}
