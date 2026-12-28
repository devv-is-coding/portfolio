import { cn } from "@/lib/cn";

// What waits for the admin is red like the menu's dot, what is live or done is gold, the rest grey.
const DOTS: Record<string, string> = {
  unread: "bg-signal",
  published: "bg-accent",
  replied: "bg-accent",
  draft: "border border-muted",
};

/** An item's status with a dot, so a list can be read at a glance: "● Published". */
export function StatusTag({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden="true" className={cn("size-2 rounded-full", DOTS[status] ?? "bg-line-strong")} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}
