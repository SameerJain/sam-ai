<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# sam.ai

Chatbot that answers as Sameer. Next 16 App Router + React 19, `@anthropic-ai/sdk`. Deployed on Vercel from `main`. No accounts, no saved chats.

## Commands

- `npm run dev` — local dev
- `npm test` — rate limiter check
- `npm run build` — must pass before pushing

## Where things live

- `lib/persona.js` — the character. All voice/fact changes go here, not in the route.
- `lib/limits.js` — the only place chat caps live (`MAX_INPUT_CHARS`, `MAX_HISTORY_MESSAGES`, `MAX_OUTPUT_TOKENS`, `MAX_ANSWER_CHARS`, `MAX_IMAGE_SIDE`, `MAX_IMAGE_CHARS`) plus the per-IP rate limit (`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`). Imported by both `app/page.js` and `app/api/chat/route.js`, so never hardcode a limit in either.
- `app/api/chat/route.js` — origin check, per-IP rate limit, request body cap, sanitizing, streaming, web search.
- `lib/ratelimit.js` — in-memory fixed-window limiter; one serverless instance only.
- `lib/samatracker.js` — Buffalo tag/person context, best-effort only.

## Rules

- No secrets in the repo. `ANTHROPIC_API_KEY` lives in Vercel (Production scope) only; preview deploys intentionally have no chat.
- Chat is stateless: don't add accounts, session cookies or saved chat history.
- Never log or echo the user's message in an error path; log the reason only.
- `proxy.js` is middleware of unknown purpose — ask before changing it.
- Leave `.claude/` and `.env*` uncommitted.

