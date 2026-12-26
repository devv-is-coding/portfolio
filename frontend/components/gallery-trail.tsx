import Link from "next/link";
import { GALLERY, type GalleryFolder } from "@/lib/gallery";

type GalleryTrailProps = {
  /** Where the trail starts: the project. */
  project: { href: string; title: string };
  /** The folders down to the one shown (last); empty in the gallery itself. */
  path: readonly GalleryFolder[];
  /** The page of a folder; null: the gallery itself. */
  href: (folderId: number | null) => string;
};

/** Where a folder is: "Dorm / Gallery / Tenant / Staff", each step but the last a link. */
export function GalleryTrail({ project, path, href }: GalleryTrailProps) {
  const steps = [
    { name: project.title, href: project.href },
    { name: GALLERY, href: href(null) },
    ...path.map((folder) => ({ name: folder.name, href: href(folder.id) })),
  ];
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-muted">
        {steps.map((step, index) => {
          const last = index === steps.length - 1;
          return (
            <li key={step.href} className="inline-flex items-center gap-x-2">
              {last ? (
                <span aria-current="page" className="text-paper">
                  {step.name}
                </span>
              ) : (
                <>
                  <Link href={step.href} className="inline-flex items-center hover:text-accent pointer-coarse:min-h-11">
                    {step.name}
                  </Link>
                  <span aria-hidden="true">/</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
