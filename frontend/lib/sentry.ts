import { consoleLoggingIntegration, type NodeOptions } from "@sentry/nextjs";

/**
 * Sentry for the Next.js server: errors from page rendering, Server Actions, route handlers
 * and the proxy reach the `javascript-nextjs` project. Off without `SENTRY_DSN`, which is
 * read when the server starts. Server only on purpose: the browser SDK added 59 KB to every
 * page (154 -> 213 KB, budget 160 KB), measured 2026-12-01.
 *
 * Nothing personal leaves the app: no user info, cookies (they hold the admin's tokens),
 * headers (visitor IPs) or request bodies (contact form, login). Only the error, its stack
 * and the page it happened on.
 *
 * Log aggregation: the server's `console.warn` and `console.error` lines also go to Sentry
 * Logs, next to the API's warnings, so they outlive Vercel's 1-hour runtime logs.
 */
export const SENTRY_OPTIONS: NodeOptions = {
  dsn: process.env.SENTRY_DSN || undefined,
  environment: process.env.NODE_ENV === "production" ? "production" : "development",
  // Every trace while developing, so one is there to look at; 10% in production.
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
  integrations: [consoleLoggingIntegration({ levels: ["warn", "error"] })],
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
  },
};
