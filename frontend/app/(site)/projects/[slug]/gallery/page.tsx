import type { Metadata } from "next";
import { Suspense } from "react";
import { GallerySkeleton } from "@/components/skeletons";
import { galleryMetadata, GalleryView } from "./_components/gallery-view";

type Props = PageProps<"/projects/[slug]/gallery">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return galleryMetadata((await params).slug, null);
}

/** A project's gallery: its folders and the pictures outside them. Rendered and cached on the first visit. */
export default function GalleryPage({ params }: Props) {
  return (
    <Suspense fallback={<GallerySkeleton />}>
      <Gallery params={params} />
    </Suspense>
  );
}

async function Gallery({ params }: Pick<Props, "params">) {
  return <GalleryView slug={(await params).slug} folderId={null} />;
}
