import type { JsonLdNode } from "@/lib/structured-data";

/** Structured data for search engines (lib/structured-data.ts); visitors see nothing. */
export function JsonLd({ nodes }: { nodes: JsonLdNode[] }) {
  // "<" is escaped so text from the API can never close the script element.
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
