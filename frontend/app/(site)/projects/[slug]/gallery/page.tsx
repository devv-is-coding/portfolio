import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame } from "@/components/site/page-frame";
import { GallerySkeleton } from "@/components/skeletons";
import { galleryMetadata, GalleryView } from "./_components/gallery-view";

type Props = PageProps<"/projects/[slug]/gallery">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return galleryMetadata((await params).slug, null);
}

/** A project's gallery: its folders and the pictures outside them. Rendered and cached on the first visit. */
export default function GalleryPage({ params }: Props) {
  return (
    <PageFrame>
      <Suspense fallback={<GallerySkeleton />}>
        <Gallery params={params} />
      </Suspense>
    </PageFrame>
  );
}

async function Gallery({ params }: Pick<Props, "params">) {
  return <GalleryView slug={(await params).slug} folderId={null} />;
}
