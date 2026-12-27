import type { Metadata } from "next";
import { Suspense } from "react";
import { PageFrame } from "@/components/site/page-frame";
import pageStyles from "@/components/site/page.module.css";
import { cn } from "@/lib/cn";
import { pageParam } from "@/lib/search-params";
import { GalleryWaiting } from "./_components/gallery-waiting";
import { galleryMetadata, GalleryView } from "./_components/gallery-view";

type Props = PageProps<"/projects/[slug]/gallery">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return galleryMetadata((await params).slug, null);
}

/** A project's gallery: its folders and the pictures outside them. */
export default function GalleryPage(props: Props) {
  return (
    <PageFrame className={cn(pageStyles.page, pageStyles.withHead)}>
      <Suspense fallback={<GalleryWaiting />}>
        <Gallery {...props} />
      </Suspense>
    </PageFrame>
  );
}

async function Gallery({ params, searchParams }: Props) {
  return <GalleryView slug={(await params).slug} folderId={null} page={pageParam((await searchParams).page)} />;
}
