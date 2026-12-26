import type { Metadata } from "next";
import { idParam } from "@/lib/admin/reads";
import { GalleryManager } from "@/app/admin/(panel)/projects/_components/gallery-manager";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Gallery" };

export default async function ProjectGalleryPage({ params }: PageProps<"/admin/projects/[id]/gallery">) {
  return <GalleryManager projectId={idParam((await params).id)} folderId={null} />;
}
