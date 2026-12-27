import { describe, expect, it } from "vitest";
import { nextPost } from "@/lib/posts";

describe("nextPost", () => {
  const posts = [{ slug: "a" }, { slug: "b" }];

  it("is the next older one, and after the oldest the newest", () => {
    expect(nextPost(posts, "a")).toEqual({ slug: "b" });
    expect(nextPost(posts, "b")).toEqual({ slug: "a" });
  });

  it("is nothing when there is no other post", () => {
    expect(nextPost([{ slug: "a" }], "a")).toBeNull();
    expect(nextPost([], "a")).toBeNull();
  });

  it("is the newest for a post that isn't in the list yet", () => {
    expect(nextPost(posts, "new")).toEqual({ slug: "a" });
  });
});
