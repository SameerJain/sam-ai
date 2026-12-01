import { ensureTable, getSql, hasDb } from "../../../../lib/db";

export async function GET(req) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return new Response("admin not configured", { status: 503 });
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${secret}`) return new Response("forbidden", { status: 403 });
  if (!hasDb()) return new Response("no database", { status: 503 });

  const limit = Math.min(Math.max(parseInt(req.nextUrl.searchParams.get("limit") ?? "200", 10) || 200, 1), 500);
  try {
    await ensureTable();
    const sql = getSql();
    const rows = await sql`
      SELECT id, session_id, ip, country, region, city, user_agent, question, answer, model, created_at
      FROM chat_logs ORDER BY id DESC LIMIT ${limit};
    `;
    return Response.json({ rows });
  } catch (e) {
    console.error(`admin logs failed: ${e?.message}`);
    return new Response("database error", { status: 500 });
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
    const sql = getSql();
    await sql`DELETE FROM chat_logs WHERE session_id = ${sid};`;
    return Response.json({ ok: true });
  } catch (e) {
    console.error(`admin delete failed: ${e?.message}`);
    return new Response("database error", { status: 500 });
  }
}
