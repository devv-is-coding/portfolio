import { describe, expect, it } from "vitest";
import { clipDescription, pageMetadata, SHARE_IMAGE } from "@/lib/metadata";

describe("clipDescription", () => {
  it("keeps a short text, on one line", () => {
    expect(clipDescription("  A site\n for runners. ")).toBe("A site for runners.");
  });

  it("keeps the whole sentences that fit", () => {
    const first = `${"a".repeat(100)}.`;

    expect(clipDescription(`${first} ${"b".repeat(100)}.`)).toBe(first);
  });

  it("cuts a long sentence at a word, within 160 characters", () => {
    const clipped = clipDescription("word, ".repeat(60));

    expect(clipped.length).toBeLessThanOrEqual(160);
    expect(clipped.endsWith("word…")).toBe(true);
  });

  it("does not stop at a very short first sentence", () => {
    expect(clipDescription(`Hi. ${"word ".repeat(60)}`).length).toBeGreaterThan(100);
  });

  it("cuts a single endless word", () => {
    expect(clipDescription("x".repeat(500))).toBe(`${"x".repeat(159)}…`);
  });
});

describe("pageMetadata", () => {
  it("falls back to the site's title, description and share image", () => {
    const metadata = pageMetadata({ path: "/" });

    expect(metadata).not.toHaveProperty("title");
    expect(metadata).not.toHaveProperty("description");
    expect(metadata.alternates?.canonical).toBe("/");
    expect(metadata.openGraph).toMatchObject({ url: "/", siteName: "Devin Bendaño", images: [SHARE_IMAGE] });
  });

  it("previews a page's own picture, cropped, and keeps the site's name", () => {
    const { openGraph } = pageMetadata({
      path: "/projects/shop",
      title: "Shop",
      image: { url: "https://ik.imagekit.io/demo/shop.png", alt_text: null },
    });

    expect(openGraph).toMatchObject({
      siteName: "Devin Bendaño",
      type: "website",
      images: [{ width: 1200, height: 630, alt: "Shop" }],
    });
    expect(JSON.stringify(openGraph?.images)).toContain("w-1200%2Ch-630");
  });

  it("marks a post as an article", () => {
    const { openGraph } = pageMetadata({
      path: "/blog/post",
      title: "Post",
      article: { publishedTime: "2026-11-21T00:00:00" },
    });

    expect(openGraph).toMatchObject({ type: "article", publishedTime: "2026-11-21T00:00:00", images: [SHARE_IMAGE] });
  });
});
