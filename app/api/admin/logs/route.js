import { hasDb, withTimeout } from "../../../../lib/db";

export async function GET(req) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return new Response("admin not configured", { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) return new Response("forbidden", { status: 403 });
  if (!hasDb()) return new Response("no database", { status: 503 });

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
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return new Response("admin not configured", { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) return new Response("forbidden", { status: 403 });
  if (!hasDb()) return new Response("no database", { status: 503 });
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
