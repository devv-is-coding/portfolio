import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "./markdown";

const render = (markdown: string, minHeading?: 2 | 4) => renderToStaticMarkup(<Markdown minHeading={minHeading}>{markdown}</Markdown>);

describe("Markdown", () => {
  it("keeps the number a list starts with", () => {
    const html = render("1. one\n\ntext\n\n2. two");
    expect(html.match(/<ol[^>]*>/g)).toEqual(["<ol>", '<ol start="2">']);
  });

  it("keeps headings below the page's own", () => {
    expect(render("# One\n\n### Three")).toMatch(/<h2>One<\/h2>\s*<h3>Three<\/h3>/);
    expect(render("# One\n\n##### Five", 4)).toMatch(/<h4>One<\/h4>\s*<h5>Five<\/h5>/);
  });

  it("opens other sites in a new tab and drops unsafe addresses and raw HTML", () => {
    expect(render("[a](https://example.com)")).toContain('target="_blank" rel="noopener noreferrer"');
    expect(render("[a](/about)")).not.toContain("target");
    const unsafe = render("[a](javascript:alert) <script>x</script>");
    expect(unsafe).not.toContain("javascript:");
    expect(unsafe).not.toContain("<script>");
  });

  it("lets wide code and tables scroll by themselves", () => {
    expect(render("```\ncode\n```")).toMatch(/<pre data-scrolls="true"/);
    expect(render("| a |\n| - |\n| b |")).toMatch(/<div data-scrolls="true"[^>]*><table>/);
  });
});
