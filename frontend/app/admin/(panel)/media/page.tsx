import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/admin-ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { ListPagination } from "@/components/admin/list-pagination";
import { MediaDialog } from "@/components/admin/media-dialog";
import { LargePicture, MediaTile, TILE_GRID } from "@/components/admin/media-tile";
import { ResourceForm } from "@/components/admin/resource-form";
import { EmptyState } from "@/components/ui/empty-state";
import { ADMIN_PAGE_SIZE, keepPageInRange } from "@/lib/admin/list-pages";
import { asAdmin } from "@/lib/auth/session";
import { pageParam } from "@/lib/search-params";
import { MediaUploader } from "./_components/media-uploader";
import { deleteMedia, saveMediaAlt } from "./_lib/actions";
import { MEDIA_FIELDS } from "./_lib/fields";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Media" };

const KB = 1024;

function fileSize(bytes: number): string {
  return bytes < KB * KB ? `${Math.round(bytes / KB)} KB` : `${(bytes / KB / KB).toFixed(1)} MB`;
}

/** The file name without ImageKit's leading slash. */
function fileName(path: string): string {
  return path.replace(/^\//, "");
}

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  const page = pageParam((await searchParams).page);
  const list = await asAdmin((api) => api.GET("/admin/media", { params: { query: { page, size: ADMIN_PAGE_SIZE } } }));
  keepPageInRange(list, "/media");
  const { items } = list;

  return (
    <>
      <PageHeader title="Media" note={`${list.total} ${list.total === 1 ? "file" : "files"} in the library`} />
      <MediaUploader />
      <div className="mt-8">
        {items.length === 0 ? (
          <EmptyState title="No files yet">Upload an image or a PDF above.</EmptyState>
        ) : (
          <ul aria-label="Files" className={TILE_GRID}>
            {items.map((item) => {
              const image = item.kind === "image" ? item : null;
              const size = item.width && item.height ? `${item.width}×${item.height} · ` : "";
              const details = size + fileSize(item.size_bytes);
              return (
                <li key={item.id}>
                  <MediaDialog
                    title={item.alt_text ?? "No alt text"}
                    tile={<MediaTile image={image} name={item.alt_text} details={details} />}
                    picture={
                      image ? (
                        <LargePicture image={image} />
                      ) : (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex h-60 items-center justify-center rounded-panel bg-ink-raised font-display text-4xl text-muted hover:text-accent"
                        >
                          Open PDF ↗
                        </a>
                      )
                    }
                  >
                    <p className="text-sm break-all text-muted">
                      {fileName(item.file_path)}
                      <br />
                      {item.mime_type} · {details} ·{" "}
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-accent">
                        original ↗
                      </a>
                    </p>
                    <ResourceForm
                      fields={MEDIA_FIELDS}
                      action={saveMediaAlt.bind(null, item.id)}
                      values={item}
                      submitLabel="Save alt text"
                    />
                    <DeleteButton action={deleteMedia.bind(null, item.id)} what={`${fileName(item.file_path)} (pages using it lose it)`} />
                  </MediaDialog>
                </li>
              );
            })}
          </ul>
        )}
        <ListPagination path="/media" list={list} />
      </div>
    </>
  );
}
