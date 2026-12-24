<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# sam.ai

Chatbot that answers as Sameer. Next 16 App Router + React 19, `@anthropic-ai/sdk`, `postgres`. Deployed on Vercel from `main`. No accounts; every chat turn is logged server-side for the owner.

## Commands

- `npm run dev` — local dev
- `npm test` — rate limiter and request-body checks
- `npm run build` — must pass before pushing

## Where things live

- `lib/persona.js` — loads the character from `SAM_PERSONA`. The text is private: edit `persona.private.txt` (git-ignored, owner's PC), update `SAM_PERSONA` in Vercel, then redeploy. Never commit it.
- `lib/limits.js` — the only place chat caps live (`MAX_INPUT_CHARS`, `MAX_HISTORY_MESSAGES`, `MAX_OUTPUT_TOKENS`, `MAX_IMAGE_SIDE`, `MAX_IMAGE_CHARS`, `MAX_BODY_BYTES`, `REPLY_TIMEOUT_MS`) plus the per-IP rate limit (`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`). Imported by both `app/page.js` and `app/api/chat/route.js`, so never hardcode a limit in either.
- `app/api/chat/route.js` — origin check, per-IP rate limit, request body cap, image checks, sanitizing, reply timeout, streaming, web search, DB logging.
- `app/api/admin/logs/route.js` + `app/admin/` — `/admin` log viewer, gated by `ADMIN_SECRET`.
- `lib/db.js` — lazy `chat_logs` table, one retry on cold-start connect timeouts.
- `lib/chat-body.js` — builds the page's request body, dropping old messages until it fits `MAX_BODY_BYTES`.
- `lib/ratelimit.js` — in-memory fixed-window limiter; one serverless instance only.
- `lib/site.js` — the one real host and the failed-reply marker.
- `lib/samatracker.js` — Buffalo tag/person context, best-effort only.

## Rules

- No secrets in the repo. `ANTHROPIC_API_KEY`, `DATABASE_URL_POOLED`, `POSTGRES_URL`, `ADMIN_SECRET`, `SAM_PERSONA` live in Vercel (Production scope) only; preview deploys intentionally have no chat.
- The owner wants every chat and reply stored in `chat_logs` and readable at `/admin` (decided 2026-12-03). Don't remove the logging or `/admin`. No accounts, and nothing saved in the visitor's browser.
- Chat must keep working when the DB is down: logging is best-effort and swallowed.
- Never log or echo the user's message in an error path; log the reason only.
- `proxy.js` sends any other `*.vercel.app` host (preview and deployment URLs, which have no chat) to `SITE_HOST` — ask before changing it.
- Leave `.claude/` and `.env*` uncommitted.

