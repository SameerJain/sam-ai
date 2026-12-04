import { hasDb, withTimeout } from "../../../../lib/db";
import { RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "../../../../lib/limits";
import { rateLimiter } from "../../../../lib/ratelimit";

// Caps password guesses per IP, separate from the chat budget. Per serverless instance, so it only
// slows guessing down; a long random ADMIN_SECRET is the real lock.
const limited = rateLimiter(RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);

// The error response for a caller who may not read the logs, or null.
function denied(req) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim();
  if (ip && limited(ip)) return new Response("slow down", { status: 429 });
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return new Response("admin not configured", { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("forbidden", { status: 403 });
  if (!hasDb()) return new Response("no database", { status: 503 });
  return null;
}

export async function GET(req) {
  const no = denied(req);
  if (no) return no;

  const limit = Math.min(Math.max(parseInt(req.nextUrl.searchParams.get("limit") ?? "200", 10) || 200, 1), 500);
  // Read only: no table setup here (it took locks and hung the page). No table yet = no logs yet.
  try {
    const rows = await withTimeout((sql) => sql`
      SELECT id, session_id, ip, country, region, city, user_agent, question, answer, model, created_at
      FROM chat_logs ORDER BY id DESC LIMIT ${limit};
    `);
    return Response.json({ rows });
  } catch (e) {
    if (e?.code === "42P01") return Response.json({ rows: [] }); // undefined_table
    console.error(`admin logs failed: ${e?.message}`);
    return new Response(/timed out/.test(e?.message) ? "database timed out, hit refresh" : "database error", { status: 500 });
  }
}

export async function DELETE(req) {
  const no = denied(req);
  if (no) return no;
  const sid = req.nextUrl.searchParams.get("session");
  if (!sid) return new Response("bad request", { status: 400 });

  try {
    await withTimeout((sql) => sql`DELETE FROM chat_logs WHERE session_id = ${sid};`);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(`admin delete failed: ${e?.message}`);
    return new Response("database error", { status: 500 });
  }
}
