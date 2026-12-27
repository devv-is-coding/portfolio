import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame } from "@/components/site/page-frame";
import { GallerySkeleton } from "@/components/skeletons";
import { galleryMetadata, GalleryView } from "../_components/gallery-view";

type Props = PageProps<"/projects/[slug]/gallery/[folderId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, folderId } = await params;
  return galleryMetadata(slug, Number(folderId));
}

/** One folder of a project's gallery, at any depth. Anything that isn't one of its folders is a 404. */
export default function GalleryFolderPage({ params }: Props) {
  return (
    <PageFrame>
      <Suspense fallback={<GallerySkeleton />}>
        <Folder params={params} />
      </Suspense>
    </PageFrame>
  );
}

async function Folder({ params }: Pick<Props, "params">) {
  const { slug, folderId } = await params;
  return <GalleryView slug={slug} folderId={Number(folderId)} />;
}
