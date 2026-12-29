import { cn } from "@/lib/cn";

// Line drawings on a 24 x 24 grid.
const DRAWINGS = {
  dashboard: "M4 4h6v7H4z M14 4h6v4h-6z M14 12h6v8h-6z M4 15h6v5H4z",
  messages: "M3 6h18v12H3z M3 7l9 6 9-6",
  portfolio: "M3 8h18v11H3z M9 8V5h6v3 M3 13h18",
  profile: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
  projects: "M3 6h6l2 2h10v11H3z",
  skills: "M13 3 5 14h6l-1 7 8-11h-6z",
  experience: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
  education: "M2 9l10-5 10 5-10 5z M6 11v5c3 3 9 3 12 0v-5",
  certifications: "M12 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z M9 13l-2 8 5-3 5 3-2-8",
  blog: "M4 20l1-5L16 4l4 4L9 19z M13 7l4 4",
  posts: "M6 3h9l4 4v14H6z M9 11h7 M9 15h7",
  categories: "M12 3l9 5-9 5-9-5z M3 13l9 5 9-5",
  tags: "M3 3h9l9 9-9 9-9-9z M7.5 7.5h.01",
  site: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c4 5 4 13 0 18-4-5-4-13 0-18z",
  media: "M3 4h18v16H3z M3 17l5-5 4 4 3-3 6 5 M15.5 8.5h.01",
  settings: "M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4",
  password: "M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4",
  logout: "M10 4H4v16h6 M9 12h11 M16 8l4 4-4 4",
  sidebar: "M3 5h18v14H3z M9 5v14",
  chevron: "M6 9l6 6 6-6",
} as const;

export type MenuIconName = keyof typeof DRAWINGS;

export function MenuIcon({ name, className }: { name: MenuIconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-4.5 shrink-0", className)}
    >
      <path d={DRAWINGS[name]} />
    </svg>
  );
}
