import type { Metadata } from "next";
import { idParam } from "@/lib/admin/reads";
import { GalleryManager } from "@/app/admin/(panel)/projects/_components/gallery-manager";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Gallery folder" };

export default async function ProjectFolderPage({ params }: PageProps<"/admin/projects/[id]/gallery/[folderId]">) {
  const { id, folderId } = await params;
  return <GalleryManager projectId={idParam(id)} folderId={idParam(folderId)} />;
}
