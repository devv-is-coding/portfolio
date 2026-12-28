import type { Metadata } from "next";
import { DataTable, PageHeader } from "@/components/admin/admin-ui";
import { StatusTag } from "@/components/admin/status-tag";
import { ButtonLink } from "@/components/ui/button-link";
import { asAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { ListPagination } from "@/components/admin/list-pagination";
import { ADMIN_PAGE_SIZE, keepPageInRange } from "@/lib/admin/list-pages";
import { projectTypeLabel } from "@/lib/projects";
import { pageParam } from "@/lib/search-params";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsAdminPage({ searchParams }: PageProps<"/admin/projects">) {
  const page = pageParam((await searchParams).page);
  const list = await asAdmin((api) =>
    api.GET("/admin/projects", { params: { query: { page, size: ADMIN_PAGE_SIZE, sort: "display_order" } } }),
  );
  keepPageInRange(list, "/projects");
  const { items } = list;
  return (
    <>
      <PageHeader
        title="Projects"
        action={
          <ButtonLink href="/projects/new" size="sm">
            New project
          </ButtonLink>
        }
      />
      <DataTable
        items={items}
        href={(project) => `/projects/${project.id}`}
        thumbnail={(project) => project.thumbnail}
        empty="No projects yet"
        columns={[
          { label: "Title", value: (project) => project.title },
          { label: "Type", value: (project) => projectTypeLabel(project.project_type), minor: true },
          { label: "Status", value: (project) => <StatusTag status={project.status} /> },
          { label: "Featured", value: (project) => (project.is_featured ? "Yes" : "—"), minor: true },
          { label: "Published", value: (project) => (project.published_at ? formatDate(project.published_at) : "—"), minor: true, nowrap: true },
          { label: "Order", value: (project) => project.display_order, minor: true },
        ]}
      />
      <ListPagination path="/projects" list={list} />
    </>
  );
}
