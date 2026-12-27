import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageLinks } from "./page-links";

const render = (page: number, pages: number) => renderToStaticMarkup(<PageLinks page={page} pages={pages} href={(target) => `/projects?page=${target}`} />);

describe("PageLinks", () => {
  it("links to the page before and after", () => {
    const html = render(2, 3);
    expect(html).toContain('href="/projects?page=1"');
    expect(html).toContain('href="/projects?page=3"');
    expect(html).toContain("2 of 3");
  });

  it("leaves out what leads nowhere", () => {
    expect(render(1, 3)).not.toContain("Back");
    expect(render(3, 3)).not.toContain("Next");
    expect(render(1, 1)).toBe("");
  });

  it("leads back to the last page from one that doesn't exist", () => {
    const html = render(99, 3);
    expect(html).toContain('href="/projects?page=3"');
    expect(html).not.toContain("99 of 3");
  });
});
