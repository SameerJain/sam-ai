import postgres from "postgres";

// Works with any standard postgres:// connection string (Neon, Prisma pooled,
// Supabase, ...). Uses the pooled URL when available and a single connection,
// which is what serverless functions want.
export function connectionString() {
  const raw =
    process.env.DATABASE_URL_POOLED ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL ||
    "";
  // Prisma accelerated URLs (prisma+postgres://...) only work through Prisma
  // Client, not plain SQL drivers. Refuse those so the caller can report it.
  if (raw.startsWith("prisma+")) return null;
  return raw || null;
}

let client = null;
export function getSql() {
  const url = connectionString();
  if (!url) throw new Error("no database");
  if (!client) {
    client = postgres(url, {
      max: 1,
      idle_timeout: 60,
      connect_timeout: 30,
      // Pooled endpoints (pgbouncer-style) can't use prepared statements.
      prepare: false,
      onnotice: () => {}, // "already exists, skipping" from the table setup otherwise fills the logs on every cold start
    });
  }
  return client;
}

// One row per chat turn: the visitor's question + Sam's full reply + where it came from.
// Table is created lazily so the first deploy needs no manual migration.
// Runs once per warm instance; a failure clears it so the next call retries.
let ready = null;
export function ensureTable() {
  ready ??= createTable().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}

async function createTable() {
  const sql = getSql();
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
  `;
  await sql`CREATE INDEX IF NOT EXISTS chat_logs_session_idx ON chat_logs (session_id, id);`;
  await sql`CREATE INDEX IF NOT EXISTS chat_logs_created_idx ON chat_logs (created_at DESC);`;
}

// Runs a DB call with a hard time limit. On timeout the (likely dead) connection is
// dropped so the next request on this warm instance starts fresh instead of hanging too.
export async function withTimeout(fn, ms = 15000) {
  let timer;
  try {
    return await Promise.race([
      fn(getSql()),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`db timed out after ${ms}ms`)), ms);
      }),
    ]);
  } catch (e) {
    if (/timed out|CONNECT_TIMEOUT|ECONNRESET|CONNECTION_/.test(e?.message ?? e?.code ?? "")) {
      client?.end({ timeout: 0 }).catch(() => {});
      client = null;
      ready = null;
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function hasDb() {
  return connectionString() !== null;
}
