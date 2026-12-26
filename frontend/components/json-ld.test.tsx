import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/json-ld";

describe("JsonLd", () => {
  it("keeps text from the API inside the script element", () => {
    const html = renderToStaticMarkup(<JsonLd nodes={[{ "@type": "Thing", name: "</script><b>x" }]} />);
    const json = html.replace(/^<script type="application\/ld\+json">|<\/script>$/g, "");

    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(JSON.parse(json)).toEqual({
      "@context": "https://schema.org",
      "@graph": [{ "@type": "Thing", name: "</script><b>x" }],
    });
  });
});
