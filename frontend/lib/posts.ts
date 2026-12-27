/** The post to read after this one: the next older, after the oldest the newest; null without another. */
export function nextPost<T extends { slug: string }>(posts: readonly T[], slug: string): T | null {
  const next = posts[(posts.findIndex((post) => post.slug === slug) + 1) % posts.length];
  return next && next.slug !== slug ? next : null;
}
