import * as Sentry from "@sentry/nextjs";

// Next.js runs register() once when the server starts. The app uses the Node.js runtime only
// (no route opts into the edge runtime), so there is no edge configuration.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config");
  }
}

// Errors from Server Components, Server Actions, route handlers and the proxy.
export const onRequestError = Sentry.captureRequestError;
