import { PERSONA } from "../../../lib/persona";
import { hasDb } from "../../../lib/db";

// Config presence only: no provider or database calls, nothing secret.
export async function GET() {
  return Response.json(
    {
      status: "ok",
      chatConfigured: Boolean(PERSONA && process.env.ANTHROPIC_API_KEY),
      dbConfigured: hasDb(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
