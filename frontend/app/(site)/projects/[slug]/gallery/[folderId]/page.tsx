import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame } from "@/components/site/page-frame";
import pageStyles from "@/components/site/page.module.css";
import { cn } from "@/lib/cn";
import { pageParam } from "@/lib/search-params";
import { GalleryWaiting } from "../_components/gallery-waiting";
import { galleryMetadata, GalleryView } from "../_components/gallery-view";

type Props = PageProps<"/projects/[slug]/gallery/[folderId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, folderId } = await params;
  return galleryMetadata(slug, Number(folderId));
}

/** One folder of a project's gallery, at any depth. Anything that isn't one of its folders is a 404. */
export default function GalleryFolderPage(props: Props) {
  return (
    <PageFrame className={cn(pageStyles.page, pageStyles.withHead)}>
      <Suspense fallback={<GalleryWaiting />}>
        <Folder {...props} />
      </Suspense>
    </PageFrame>
  );
}

async function Folder({ params, searchParams }: Props) {
  const { slug, folderId } = await params;
  return <GalleryView slug={slug} folderId={Number(folderId)} page={pageParam((await searchParams).page)} />;
}
