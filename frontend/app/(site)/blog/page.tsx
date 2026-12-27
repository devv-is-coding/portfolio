import { Suspense } from "react";
import { LevelUp } from "@/components/site/level-up";
import { PageFrame } from "@/components/site/page-frame";
import { PageHead, Tabs } from "@/components/site/page-head";
import { PageLinks } from "@/components/site/page-links";
import pageStyles from "@/components/site/page.module.css";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import { getCategories, getPosts, getTags } from "@/lib/api/public";
import { cn } from "@/lib/cn";
import { firstParam, listHref, pageParam } from "@/lib/search-params";
import { pageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { PostCard } from "./_components/post-card";
import styles from "./_components/writing.module.css";

export const metadata = pageMetadata({
  path: "/blog",
  title: "Writing on Web Development",
  description: `Articles by ${SITE.name}, a full-stack developer in the Philippines: how projects are built, the decisions behind them and the lessons learned.`,
});

const PAGE_SIZE = 6;
// With more posts than this on a page there is no room for how each one starts.
const WITH_EXCERPT = 4;
// How wide a cover is with so many posts on the page.
// (On phones the page says a little less than the real 94vw: the file is one step smaller,
// which nobody sees, and the first cover is there sooner.)
const SIZES = ["", "60vw", "49vw", "33vw", "49vw", "49vw", "33vw"];

type Props = Pick<PageProps<"/blog">, "searchParams">;

/** The posts as equal boxes. Every category, tag and page is an address of its own. */
export default function BlogPage({ searchParams }: PageProps<"/blog">) {
  return (
    <PageFrame className={cn(pageStyles.page, pageStyles.withHead)}>
      <LevelUp to="/" />
      <PageHead title="Writing">
        <Suspense>
          <Filters searchParams={searchParams} />
        </Suspense>
      </PageHead>
      <Suspense fallback={<Tile className={styles.none} />}>
        <PostList searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

async function readFilters(searchParams: Props["searchParams"]) {
  const params = await searchParams;
  return { category: firstParam(params.category), tag: firstParam(params.tag), page: pageParam(params.page) };
}

/** Categories, when there is a choice; with a tag, what it is and the way out. */
async function Filters({ searchParams }: Props) {
  const { category, tag } = await readFilters(searchParams);
  if (tag) {
    const name = (await getTags()).find(({ slug }) => slug === tag)?.name ?? tag;
    return (
      <div className={styles.tag}>
        <p>Posts about {name}</p>
        <SiteButton href="/blog" tone="cream">
          Show all posts
        </SiteButton>
      </div>
    );
  }
  const categories = await getCategories();
  if (categories.length < 2) {
    return null;
  }
  return (
    <Tabs
      label="Kind of post"
      items={[
        { text: "All", href: "/blog", current: !category },
        ...categories.map(({ slug, name }) => ({ text: name, href: listHref("/blog", { category: slug }), current: slug === category })),
      ]}
    />
  );
}

async function PostList({ searchParams }: Props) {
  const { category, tag, page } = await readFilters(searchParams);
  const { items, total, pages } = await getPosts({ page, size: PAGE_SIZE, category, tag });
  if (items.length === 0) {
    const isFiltered = Boolean(category || tag) || total > 0;
    return (
      <Tile className={styles.none}>
        <p>{total > 0 ? "Nothing on this page." : isFiltered ? "No posts here yet." : "No posts yet."}</p>
        {isFiltered && (
          <SiteButton href="/blog" tone="cream">
            Show all posts
          </SiteButton>
        )}
      </Tile>
    );
  }
  return (
    <div className={styles.list}>
      <div className={styles.posts} data-count={items.length}>
        {items.map((post, index) => (
          <PostCard
            key={post.id}
            post={post}
            hasExcerpt={items.length <= WITH_EXCERPT}
            sizes={`(max-width: 640px) 88vw, (orientation: portrait) 49vw, ${SIZES[items.length]}`}
            isFirst={index === 0}
          />
        ))}
      </div>
      <PageLinks page={page} pages={pages} href={(target) => listHref("/blog", { category, tag, page: target })} />
    </div>
  );
}
