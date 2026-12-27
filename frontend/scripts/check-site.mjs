#!/usr/bin/env node
/**
 * Opens every page of a running site at every screen size and reports what is wrong: a page
 * that scrolls on a computer or tablet, something cut off or too small, a missing picture, a
 * jump while loading, too much JavaScript, an error in the console. Exits 1 on any finding.
 *
 *   node scripts/check-site.mjs --site http://localhost:3210 --devices computers
 *
 *   --devices  computers, tablets or phones (default: all three)
 *   --sizes    1531x695,390x844 instead of a group's sizes
 *   --pages    /about,/contact instead of every page in the sitemap, the galleries and some filters
 *   --engine   chromium (default), firefox or webkit
 *   --shots    a folder for a picture of every page at every size
 *   --heads    a JSON file for what search engines read: titles, share tags, structured data
 *   --pictures folders with copies of the ImageKit pictures (name.webp), to spare the network
 *
 * Playwright comes from the globally installed @playwright/cli, so it is no dependency.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, extname, join } from "node:path";
import { parseArgs } from "node:util";

const SIZES = {
  computers: "1920x950 3440x1300 2560x1300 2560x950 1914x869 1707x820 1690x800 1536x864 1531x695 1440x900 1440x700 1366x625 1280x720 1280x600 1180x693",
  tablets: "1024x768 1366x1024 1280x800 1180x820 1112x834 1024x1366 820x1180 800x1280 768x1024 744x1050 712x1138",
  phones: "390x844 430x932 412x915 390x664 375x667 360x740 360x560 320x568 932x430 844x390 667x375",
};
// The owner's windows: loaded fresh too, so what only goes wrong on loading shows as well.
const FRESH = ["1531x695", "1180x693"];
const LISTS = ["/projects", "/blog"];
// Two dozen skills to filter by look alike: a few of each kind of filter are enough.
const EACH_FILTER = 3;
const SCRIPT_LIMIT = 160_000;
const SHIFT_LIMIT = 0.1;
const AT_ONCE = 4;

const { values: options } = parseArgs({
  options: {
    site: { type: "string", default: "http://localhost:3210" },
    devices: { type: "string", default: "computers,tablets,phones" },
    sizes: { type: "string" },
    pages: { type: "string" },
    engine: { type: "string", default: "chromium" },
    shots: { type: "string" },
    heads: { type: "string" },
    pictures: { type: "string", default: "" },
  },
});

const globalModules = execSync("npm root -g", { encoding: "utf8" }).trim();
const playwright = createRequire(join(globalModules, "@playwright/cli/node_modules/playwright/package.json"))("playwright");
const checkPage = readFileSync(join(import.meta.dirname, "check-page.js"), "utf8");

async function html(path) {
  const response = await fetch(new URL(path, options.site));
  return (await response.text()).replaceAll("&amp;", "&");
}

/** The sitemap's pages, the ones it leaves out, every gallery folder and a few of each filter. */
async function findPages() {
  const listed = [...(await html("/sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
  const pages = new Set([...listed, "/privacy", "/no-such-page"]);
  const seen = new Set();
  let next = [...LISTS, ...listed.filter((page) => page.startsWith("/projects/"))];
  while (next.length > 0) {
    const found = await Promise.all(
      next.map(async (page) => [...(await html(page)).matchAll(/href="(\/(?:projects|blog)[^"#]*)"/g)].map(([, href]) => href)),
    );
    next.forEach((page) => seen.add(page));
    const links = [...new Set(found.flat())];
    const galleries = links.filter((href) => href.includes("/gallery"));
    const filters = Object.values(Object.groupBy(links.filter((href) => /\?[^&]+$/.test(href) && !galleries.includes(href)), (href) => href.split("=")[0]));
    [...galleries, ...filters.flatMap((same) => same.slice(0, EACH_FILTER))].forEach((href) => pages.add(href));
    // Only galleries lead deeper; a filter's own links are more filters.
    next = galleries.filter((href) => !seen.has(href));
  }
  return [...pages];
}

const findings = new Map();
let views = 0;

function report(page, size, texts) {
  views += 1;
  for (const text of texts) {
    // The same thing at another size differs in its number only: one line for all of them.
    const key = `${page}  ${text.replace(/\bby \d+|(?<=SCROLLS |SIDEWAYS )\d+/g, "").replace(/ +/g, " ").trim()}`;
    findings.set(key, [...(findings.get(key) ?? []), { size, text }]);
  }
}

const pictureFolders = options.pictures.split(",").filter(Boolean);

async function openContext(browser, size) {
  const [width, height] = size.split("x").map(Number);
  const isPhone = SIZES.phones.includes(size);
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: isPhone,
    ...(options.engine === "firefox" ? {} : { isMobile: isPhone }),
  });
  if (pictureFolders.length > 0) {
    await context.route("https://ik.imagekit.io/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      const file = pictureFolders.map((folder) => join(folder, `${basename(pathname, extname(pathname))}.webp`)).find(existsSync);
      await (file ? route.fulfill({ path: file, contentType: "image/webp" }) : route.continue());
    });
  }
  await context.addInitScript(() => {
    globalThis.layoutShift = 0;
    if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          globalThis.layoutShift += entry.hadRecentInput ? 0 : entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    }
  });
  return context;
}

async function settle(tab) {
  // A page's heading arrives with its data, after its waiting boxes.
  await tab.waitForFunction(() => [...document.querySelectorAll("h1")].some((heading) => heading.checkVisibility()), null, { timeout: 5000 }).catch(() => {});
  await tab.evaluate(async () => {
    await document.fonts.ready;
    const waiting = [...document.images].filter((image) => !image.complete && image.checkVisibility() && image.getBoundingClientRect().top < innerHeight);
    const loaded = waiting.map((image) => new Promise((resolve) => { image.onload = image.onerror = resolve; }));
    await Promise.race([Promise.all(loaded), new Promise((resolve) => setTimeout(resolve, 5000))]);
    await new Promise((resolve) => setTimeout(resolve, 120));
  });
}

async function checkAtSizes(browser, page, sizes) {
  const context = await openContext(browser, sizes[0]);
  const tab = await context.newPage();
  const errors = [];
  tab.on("pageerror", (error) => errors.push(`CONSOLE ${String(error).slice(0, 160)}`));
  tab.on("console", (message) => {
    const isOwnAddress = new URL(message.location().url || options.site, options.site).pathname === page;
    if (message.type() === "error" && !isOwnAddress) {
      errors.push(`CONSOLE ${message.text().slice(0, 160)} ${message.location().url}`);
    }
  });
  try {
    await tab.goto(new URL(page, options.site).href, { waitUntil: "load" });
    for (const [index, size] of sizes.entries()) {
      const [width, height] = size.split("x").map(Number);
      if (index > 0) {
        await tab.setViewportSize({ width, height });
      }
      await settle(tab);
      let found = await tab.evaluate(checkPage);
      if (found.length > 0) {
        // A busy computer may still be arranging the new size: only what stays is a finding.
        await tab.waitForTimeout(500);
        found = await tab.evaluate(checkPage);
      }
      if (index === 0) {
        const { scripts, shift } = await tab.evaluate(() => ({
          scripts: performance.getEntriesByType("resource").reduce((sum, { name, encodedBodySize }) => sum + (/\.js(\?|$)/.test(name) ? encodedBodySize : 0), 0),
          shift: globalThis.layoutShift,
        }));
        if (scripts > SCRIPT_LIMIT) found.push(`SCRIPTS ${scripts} bytes`);
        if (shift > SHIFT_LIMIT) found.push(`SHIFT ${shift.toFixed(2)}`);
      }
      if (options.shots) {
        const name = `${page.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"}-${size}.png`;
        await tab.screenshot({ path: join(options.shots, name), fullPage: SIZES.phones.includes(size) });
      }
      report(page, size, [...found, ...errors.splice(0)]);
    }
  } catch (error) {
    report(page, sizes[0], [`STOPPED ${String(error).split("\n")[0]}`]);
  } finally {
    await context.close();
  }
}

/** What a search engine reads, without running a script. */
async function readHeads(browser, pages) {
  const context = await browser.newContext({ javaScriptEnabled: false, userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" });
  const heads = {};
  for (const page of pages) {
    const tab = await context.newPage();
    const response = await tab.goto(new URL(page, options.site).href, { waitUntil: "domcontentloaded" });
    heads[page] = {
      status: response.status(),
      ...(await tab.evaluate(() => ({
        title: document.title,
        tags: [...document.querySelectorAll("meta[name], meta[property], link[rel=canonical]")]
          .map((tag) => `${tag.getAttribute("name") ?? tag.getAttribute("property") ?? "canonical"}: ${tag.getAttribute("content") ?? tag.getAttribute("href")}`)
          .filter((tag) => !/^(next-size-adjust|baggage|sentry-trace)/.test(tag))
          .sort(),
        structuredData: [...document.querySelectorAll("script[type='application/ld+json']")].map((script) => JSON.parse(script.textContent)),
      }))),
    };
    await tab.close();
  }
  await context.close();
  return heads;
}

const started = Date.now();
const pages = options.pages?.split(",") ?? (await findPages());
const groups = options.sizes ? [options.sizes.split(",")] : options.devices.split(",").map((device) => SIZES[device].split(" "));
if (options.shots) {
  mkdirSync(options.shots, { recursive: true });
}
const browser = await playwright[options.engine].launch();
const jobs = groups.flatMap((group) => {
  // A window can't turn into a phone: those sizes get tabs of their own.
  const phones = group.filter((size) => SIZES.phones.includes(size));
  const others = group.filter((size) => !phones.includes(size));
  const fresh = others.filter((size) => FRESH.includes(size) && size !== others[0]).map((size) => [size]);
  return pages.flatMap((page) => [others, phones, ...fresh].filter((sizes) => sizes.length > 0).map((sizes) => [page, sizes]));
});
const count = jobs.length;
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await checkAtSizes(browser, ...job);
    }
  }),
);
if (options.heads) {
  writeFileSync(options.heads, `${JSON.stringify(await readHeads(browser, pages), null, 2)}\n`);
}
await browser.close();

for (const [key, all] of [...findings].sort(([a], [b]) => a.localeCompare(b))) {
  const sizes = [...new Set(all.map(({ size }) => size))];
  console.log(`${key}  at ${sizes.slice(0, 5).join(" ")}${sizes.length > 5 ? ` and ${sizes.length - 5} more` : ""}  (${all[0].text.match(/\d+(?=\D*$)/)?.[0] ?? ""})`);
}
console.log(`${findings.size} findings: ${pages.length} pages, ${views} views, ${count} loads, ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(findings.size > 0 ? 1 : 0);
