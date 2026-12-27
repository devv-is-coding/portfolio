import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { MediaImage } from "@/components/media-image";
import { cn } from "@/lib/cn";
import styles from "./markdown.module.css";

// Raw HTML in the Markdown is never rendered (react-markdown escapes it) and unsafe link
// targets such as `javascript:` are dropped, so content from the API can't inject scripts.
const COMPONENTS: Components = {
  a: ({ href, children }) => (
    <a href={href} {...(href?.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {children}
    </a>
  ),
  pre: ({ children }) => <pre data-scrolls>{children}</pre>,
  table: ({ children }) => (
    <div data-scrolls>
      <table>{children}</table>
    </div>
  ),
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      <MediaImage src={src} alt={alt ?? ""} width={null} height={null} sizes="(min-width: 768px) 720px, 100vw" />
    ) : null,
};

type Level = 2 | 3 | 4 | 5 | 6;

/** Headings never go above `min`, so they nest under the page's own headings. */
function headings(min: Level): Components {
  const at = (level: number) => {
    const Heading = `h${Math.min(6, Math.max(level, min)) as Level}` as const;
    function MarkdownHeading({ children }: { children?: ReactNode }) {
      return <Heading>{children}</Heading>;
    }
    return MarkdownHeading;
  };
  return { h1: at(1), h2: at(2), h3: at(3), h4: at(4), h5: at(5), h6: at(6) };
}

const BY_MIN_LEVEL = { 2: headings(2), 4: headings(4) } as const;

type MarkdownProps = {
  children: string;
  /** The highest heading level inside: 2 under a page title, 4 inside an entry with an h3. */
  minHeading?: keyof typeof BY_MIN_LEVEL;
  className?: string;
};

/** Markdown from the API (biography, descriptions, blog posts), styled for the site. */
export function Markdown({ children, minHeading = 2, className }: MarkdownProps) {
  return (
    <Prose className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ ...COMPONENTS, ...BY_MIN_LEVEL[minHeading] }}>
        {children}
      </ReactMarkdown>
    </Prose>
  );
}

/** The same look for headings, paragraphs and links written in the code. */
export function Prose({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn(styles.prose, className)}>{children}</div>;
}
