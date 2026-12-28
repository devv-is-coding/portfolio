import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/admin/admin-ui";
import { StatusTag } from "@/components/admin/status-tag";
import { cn } from "@/lib/cn";
import { asAdmin, currentAdmin } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { groupSkills } from "@/lib/skills";

// Session-gated: blocks on the server (see the panel layout).
export const instant = false;

export const metadata: Metadata = {
  title: "Dashboard",
};

type Stat = { label: string; value: number; href: string; note: string; waiting?: boolean };

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function DashboardPage() {
  // `size: 1`: only the totals are needed, except for the newest messages shown below and the
  // skills (their categories are counted; a portfolio's skills fit one page).
  const [admin, projects, projectDrafts, posts, postDrafts, skills, unread, recent] = await Promise.all([
    currentAdmin(),
    asAdmin((api) => api.GET("/admin/projects", { params: { query: { size: 1 } } })),
    asAdmin((api) => api.GET("/admin/projects", { params: { query: { size: 1, status: "draft" } } })),
    asAdmin((api) => api.GET("/admin/blog/posts", { params: { query: { size: 1 } } })),
    asAdmin((api) => api.GET("/admin/blog/posts", { params: { query: { size: 1, status: "draft" } } })),
    asAdmin((api) => api.GET("/skills", { params: { query: { size: 100 } } })),
    asAdmin((api) => api.GET("/admin/contact-messages", { params: { query: { size: 1, status: "unread" } } })),
    asAdmin((api) => api.GET("/admin/contact-messages", { params: { query: { size: 5 } } })),
  ]);
  const stats: Stat[] = [
    {
      label: "Unread messages",
      value: unread.total,
      href: "/messages?status=unread",
      note: `${count(recent.total, "message", "messages")} in all`,
      waiting: unread.total > 0,
    },
    { label: "Projects", value: projects.total, href: "/projects", note: count(projectDrafts.total, "draft", "drafts") },
    { label: "Blog posts", value: posts.total, href: "/blog/posts", note: count(postDrafts.total, "draft", "drafts") },
    {
      label: "Skills",
      value: skills.total,
      href: "/skills",
      note: count(groupSkills(skills.items).length, "category", "categories"),
    },
  ];

  return (
    <>
      <PageHeader title="Dashboard" note={`Signed in as ${admin.email}`} />
      {/* Four equal squares beside the newest messages, as tall as the window leaves room for. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[min(50%,calc(100svh-9.5rem))_minmax(0,1fr)]">
        <ul className="grid grid-cols-2 gap-4">
          {stats.map((stat) => (
            <li key={stat.label} className="aspect-square">
              <Link
                href={stat.href}
                className={cn(
                  "flex h-full flex-col justify-between rounded-card p-4 transition-colors sm:p-5",
                  stat.waiting ? "bg-accent text-accent-ink hover:bg-accent-lift" : "bg-ink-raised hover:bg-ink-lift",
                )}
              >
                <span className="font-display text-xl sm:text-2xl">{stat.label}</span>
                <span className="flex flex-col gap-1">
                  <span className="font-display text-7xl leading-none sm:text-8xl">{stat.value}</span>
                  <span className={cn("text-sm", !stat.waiting && "text-muted")}>{stat.note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <section className="flex flex-col rounded-card border border-line" aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="px-5 pt-4 pb-3 font-display text-2xl">
            Newest messages
          </h2>
          {recent.items.length === 0 && <p className="px-5 pb-5 text-muted">No messages yet.</p>}
          <ul className="flex flex-1 flex-col">
            {recent.items.map((message) => (
              <li key={message.id} className="flex max-h-28 flex-1 border-t border-line">
                <Link
                  href={`/messages/${message.id}`}
                  className="flex min-w-0 flex-1 items-center gap-4 px-5 py-3 transition-colors hover:bg-ink-raised"
                >
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{message.name}</span>
                    <span className="truncate text-sm text-muted">{message.subject ?? "(no subject)"}</span>
                  </span>
                  <span className="flex flex-col items-end text-sm">
                    <StatusTag status={message.status} />
                    <span className="whitespace-nowrap text-muted">{formatDate(message.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
