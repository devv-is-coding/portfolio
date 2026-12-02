import { connection } from "next/server";

/**
 * `{ "status": "ok" }` once the Next.js server answers, for the 5-minute uptime monitor. It
 * never calls the API: a check that did would keep the API and its free serverless database
 * awake around the clock (FastAPI Cloud's free hours, Layerbase's sleep rules). `/api/status`
 * is the one that asks the API. Checked on every request.
 */
export async function GET() {
  await connection();
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
