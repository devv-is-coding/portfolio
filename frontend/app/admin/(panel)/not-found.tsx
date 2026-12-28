import { PageHeader } from "@/components/admin/admin-ui";

/** An address without a page, or an item that was deleted. The menu beside it stays. */
export default function AdminNotFound() {
  return <PageHeader title="Page not found" note="It may have been deleted." back={{ href: "/", label: "Dashboard" }} />;
}
