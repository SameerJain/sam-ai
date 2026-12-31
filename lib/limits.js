// Single source of truth for chat size caps (client + server).
export const MAX_INPUT_CHARS = 4000;
export const MAX_HISTORY_MESSAGES = 30;
// ~12k chars. This is the answer cap: the page and the log keep the whole reply, plus the "ran out of room" note and sources after it.
export const MAX_OUTPUT_TOKENS = 3072;
// One picture per message: the page shrinks it to this long side as a JPEG, which lands well under the char cap.
export const MAX_IMAGE_SIDE = 1568;
export const MAX_IMAGE_CHARS = 1_500_000;
// Whole request: a full history of capped messages plus one picture, well under Vercel's 4.5 MB body limit.
// The page drops the oldest messages until its request fits.
export const MAX_BODY_BYTES = MAX_IMAGE_CHARS + 512 * 1024;
// The server ends a reply that runs this long (web search can stall); the page waits a little longer.
export const REPLY_TIMEOUT_MS = 90_000;
// The page gives up on a reply that goes quiet this long, well before the total cap above.
export const STALL_TIMEOUT_MS = 45_000;
// Best-effort per-IP chat cap. Per serverless instance, so it only slows abuse.
// 120 (not 30): every Discord /samai call arrives from the bot's one IP, so all
// servers share a single bucket — 30 per 10 min tripped on busy nights.
export const RATE_LIMIT_MAX = 120;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
