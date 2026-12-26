import type { Metadata } from "next";
import { imagekitShareImage } from "@/lib/imagekit";
import { SITE } from "@/lib/site";

// The size LinkedIn, Facebook and X show a large link preview at.
const SHARE_SIZE = { width: 1200, height: 630 } as const;

// About where Google cuts a description in its results.
const DESCRIPTION_LIMIT = 160;

/** The preview picture of every page without a picture of its own. */
export const SHARE_IMAGE = {
  url: "/images/share.jpg",
  ...SHARE_SIZE,
  alt: `${SITE.name}, full-stack developer`,
};

/** The Open Graph values all pages share. A page's own `openGraph` replaces them as a whole. */
export const SITE_OPEN_GRAPH = {
  type: "website",
  siteName: SITE.name,
  locale: "en_US",
  images: [SHARE_IMAGE],
} satisfies Metadata["openGraph"];

/** Text from the admin as a description: the whole sentences that fit, or cut at a word. */
export function clipDescription(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= DESCRIPTION_LIMIT) {
    return flat;
  }
  const sentences = /^.*[.!?](?=\s)/.exec(flat.slice(0, DESCRIPTION_LIMIT + 1))?.[0];
  // A very short first sentence says less than a longer cut one.
  if (sentences && sentences.length >= DESCRIPTION_LIMIT / 2) {
    return sentences;
  }
  const cut = flat.slice(0, DESCRIPTION_LIMIT);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : DESCRIPTION_LIMIT - 1).replace(/[,;:.–-]+$/, "")}…`;
}

type PageMetadataInput = {
  /** The page's address on the site: its canonical link and preview URL. */
  path: string;
  /** Left out, the site's own title or description applies. */
  title?: string;
  description?: string | null;
  /** The page's own picture (ImageKit); without one, the site's share image. */
  image?: { url: string; alt_text: string | null } | null;
  /** For a blog post: marks it as an article published then. */
  article?: { publishedTime: string | undefined };
};

/** A public page's metadata: title, description, canonical link and link preview. */
export function pageMetadata({ path, title, description, image, article }: PageMetadataInput): Metadata {
  return {
    ...(title ? { title } : {}),
    ...(description ? { description: clipDescription(description) } : {}),
    alternates: { canonical: path },
    openGraph: {
      ...SITE_OPEN_GRAPH,
      ...(article ? { type: "article", publishedTime: article.publishedTime } : {}),
      url: path,
      ...(image
        ? { images: [{ url: imagekitShareImage(image.url, SHARE_SIZE), ...SHARE_SIZE, alt: image.alt_text ?? title }] }
        : {}),
    },
  };
}
