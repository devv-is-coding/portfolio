import { PageHeader } from "@/components/admin/admin-ui";

/** An address without a page, or an item that was deleted. The menu beside it stays. */
export default function AdminNotFound() {
  return <PageHeader eyebrow="It may have been deleted" title="Page not found" back={{ href: "/", label: "Dashboard" }} />;
}
