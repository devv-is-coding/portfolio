import path from "node:path";
import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

const isProduction = process.env.NODE_ENV === "production";

/*
 * Content Security Policy without nonces: a nonce makes every page render per request and
 * rules out Partial Prerendering and caching, so scripts and styles allow 'unsafe-inline'
 * (Next.js inlines its bootstrap). Everything else is locked down. Production only: `next dev`
 * needs eval and websockets. ImageKit serves the media (ik.imagekit.io) and takes the admin's
 * uploads (upload.imagekit.io); a custom ImageKit domain must be added here. The contact form's
 * spam check is a script and a frame from Cloudflare (challenges.cloudflare.com). Plerdy (click
 * maps, replays) loads from a.plerdy.com and sends what it records there.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://a.plerdy.com",
  "frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://ik.imagekit.io",
  "font-src 'self'",
  "connect-src 'self' https://upload.imagekit.io https://a.plerdy.com wss://a.plerdy.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Ignored over plain HTTP; behind the HTTPS proxy it keeps browsers on HTTPS.
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

// Rules for a document. The build's own scripts, styles and fonts go without them: they mean
// nothing there, and a page loads a dozen of those files.
const DOCUMENT_HEADERS = [
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
  ...(isProduction ? [{ key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY }] : []),
];

/*
 * Crawlers that get a page whole, with its title, description and canonical link in <head>.
 * Project and post pages stream to everyone else, and those tags then arrive in <body>. Next.js's
 * own list has the link-preview bots; added here are Googlebot, which only trusts a canonical
 * link in <head>, and the AI search crawlers, which don't run JavaScript.
 */
const WHOLE_PAGE_CRAWLERS = new RegExp(
  `${HTML_LIMITED_BOT_UA_RE.source}|Googlebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|PerplexityBot`,
  "i",
);

const nextConfig: NextConfig = {
  htmlLimitedBots: WHOLE_PAGE_CRAWLERS,
  // Don't let `next dev` generate AGENTS.md; its instructions live in CLAUDE.md.
  agentRules: false,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/((?!_next/static/).*)", headers: DOCUMENT_HEADERS },
    ];
  },
  // Docker builds set NEXT_OUTPUT=standalone for a minimal self-contained server (see Dockerfile).
  // Vercel builds leave it unset and use Vercel's own output.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  // Monorepo: the repo root also has a package-lock.json (commitlint), so pin the
  // project root to frontend/ instead of letting Next.js infer the parent folder.
  outputFileTracingRoot: path.join(__dirname),
  turbopack: {
    root: path.join(__dirname),
    rules: {
      // Style modules keep Next.js's own handling: as "*.css" their class names would be lost.
      "*.css": {
        condition: { not: { path: "**/*.module.css" } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Sentry's build step: with SENTRY_AUTH_TOKEN (a secret, set on Vercel only) it uploads
// source maps so production stack traces are readable; without one it uploads nothing.
export default withSentryConfig(nextConfig, {
  org: "devv-company",
  project: "javascript-nextjs",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  silent: !process.env.CI,
  telemetry: false,
});
