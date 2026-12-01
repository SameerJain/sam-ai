import { sql } from "@vercel/postgres";

// One row per chat turn: the visitor's question + Sam's full reply + where it came from.
// Table is created lazily so the first deploy needs no manual migration.
export async function ensureTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS chat_logs (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      ip TEXT,
      country TEXT,
      region TEXT,
      city TEXT,
      user_agent TEXT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS chat_logs_session_idx ON chat_logs (session_id, id);
    CREATE INDEX IF NOT EXISTS chat_logs_created_idx ON chat_logs (created_at DESC);
  `;
}
