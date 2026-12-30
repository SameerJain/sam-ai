import Anthropic from "@anthropic-ai/sdk";
import { after } from "next/server";
import { PERSONA } from "../../../lib/persona";
import { MAX_BODY_BYTES, MAX_HISTORY_MESSAGES, MAX_IMAGE_CHARS, MAX_INPUT_CHARS, MAX_OUTPUT_TOKENS, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, REPLY_TIMEOUT_MS } from "../../../lib/limits";
import { FAILED_REPLY } from "../../../lib/site";
import { samatrackerContext } from "../../../lib/samatracker";
import { rateLimiter } from "../../../lib/ratelimit";
import { ensureTable, hasDb, withTimeout } from "../../../lib/db";

let client = null;
function anthropic() {
  // Built lazily so a missing key is a clean 503 below, not a module-load crash.
  client ??= new Anthropic(); // reads ANTHROPIC_API_KEY from the server env, never sent to the browser
  return client;
}
const MODEL = "claude-sonnet-5-5";
const limited = rateLimiter(RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS);
export const maxDuration = 120; // seconds; long replies with web search outlast the default function timeout

// The Discord bot sends its attachment link, which Claude fetches itself. Only Discord's own CDN, so the
// endpoint can't be pointed at any address.
const IMAGE_HOSTS = new Set(["cdn.discordapp.com", "media.discordapp.net"]);

// What a picture really is, read from its first bytes, so a mislabeled or fake upload is refused here
// instead of failing the whole turn at Claude.
function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.toString("latin1", 1, 4) === "PNG") return "image/png";
  if (b.toString("latin1", 0, 3) === "GIF") return "image/gif";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

function imageSource(image) {
  if (image?.type === "url" && typeof image.url === "string" && image.url.length <= 2000) {
    const url = URL.parse(image.url);
    if (url?.protocol === "https:" && IMAGE_HOSTS.has(url.host)) return { type: "url", url: url.href };
  }
  if (image?.type === "base64" && typeof image.data === "string" && image.data.length <= MAX_IMAGE_CHARS && /^[A-Za-z0-9+/]+={0,2}$/.test(image.data)) {
    const media_type = sniff(Buffer.from(image.data.slice(0, 16), "base64"));
    if (media_type) return { type: "base64", media_type, data: image.data };
  }
  return null;
}

function meta(req) {
  const h = (k) => req.headers.get(k) ?? null;
  const fwd = h("x-forwarded-for");
  return {
    ip: fwd ? fwd.split(",")[0].trim().slice(0, 64) : null,
    country: h("x-vercel-ip-country"),
    region: h("x-vercel-ip-country-region"),
    city: h("x-vercel-ip-city"),
    ua: (h("user-agent") ?? "").slice(0, 300),
  };
}

export async function POST(req) {
  // Only accept calls from this site's own page, so nobody can use the endpoint as a free API from elsewhere.
  const origin = URL.parse(req.headers.get("origin") ?? "");
  if (!origin || origin.host !== req.headers.get("host")) {
    return new Response("forbidden", { status: 403 });
  }
  // No rules, no chat: without them Claude would answer as itself with none of Sam's limits.
  if (!PERSONA || !process.env.ANTHROPIC_API_KEY) {
    console.error("chat not configured: persona or API key missing");
    return new Response("chat not configured", { status: 503 });
  }

  const m = meta(req);
  if (m.ip && limited(m.ip)) return new Response("slow down", { status: 429 });

  let messages, sessionId = "unknown";
  try {
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
      return new Response("too large", { status: 413 });
    }
    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) return new Response("too large", { status: 413 });
    const body = JSON.parse(raw);
    messages = body.messages;
    if (typeof body.sessionId === "string" && body.sessionId.trim()) {
      sessionId = body.sessionId.trim().slice(0, 64);
    }
  } catch {
    return new Response("bad request", { status: 400 });
  }

  // Only pass plain user/assistant text through, so the page can't inject a system prompt or other content types.
  // The one exception is a picture on the newest message that has one, so follow-ups can still see it, which can come with no text.
  const list = Array.isArray(messages) ? messages : [];
  let holder = null;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i]?.role === "user" && list[i]?.image) { holder = list[i]; break; }
  }
  const image = holder ? imageSource(holder.image) : null;
  if (holder && !image) return new Response("bad picture", { status: 400 });
  const kept = list
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && (m.content.trim() || (m === holder && image)))
    .slice(-MAX_HISTORY_MESSAGES);
  let imageIdx = holder && image ? kept.indexOf(holder) : -1;
  const clean = kept
    // toWellFormed: the cut can split an emoji in half, and Claude 400s on that text every turn after.
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_INPUT_CHARS).toWellFormed() }));
  // Trimming the history can leave Sam's reply first, which the API rejects. Drop it so long chats keep working.
  if (clean[0]?.role === "assistant") { clean.shift(); if (imageIdx > 0) imageIdx--; }
  if (clean[0]?.role !== "user" || clean.at(-1)?.role !== "user") {
    return new Response("bad request", { status: 400 });
  }
  const question = clean.at(-1).content;
  if (image && imageIdx >= 0) {
    const text = clean[imageIdx].content;
    clean[imageIdx].content = [{ type: "image", source: image }, { type: "text", text: text.trim() || "what do you think of this" }];
  }

  // Buffalo locals first: Samatracker cache when a tag/person is mentioned.
  // Best-effort, never blocks chat on failure.
  let system = PERSONA;
  try {
    const extra = await samatrackerContext(question);
    if (extra) system += `\n\n${extra}`;
  } catch {}

  const tools = [
    {
      type: "web_search_20250305",
      name: "web_search",
      max_uses: 3,
      ...(m.country
        ? {
            user_location: {
              type: "approximate",
              ...(m.city ? { city: m.city } : {}),
              ...(m.region ? { region: m.region } : {}),
              country: m.country,
            },
          }
        : {}),
    },
  ];
  let stream;
  // Ends a reply that runs past the cap (a stuck web search), so it fails with a retry instead of hanging.
  const deadline = AbortSignal.timeout(REPLY_TIMEOUT_MS);

  let full = "";
  let finish;
  const finished = new Promise((r) => (finish = r));

  const body = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      let sent = false;
      // Enqueue throws once the visitor has gone (tab closed, page gave up); keep going so the turn still gets logged.
      const push = (text) => {
        full += text;
        try { controller.enqueue(enc.encode(text)); } catch {}
      };
      try {
        let convo = clean;
        const blocks = [];
        let result;
        // Web search can pause a turn midway (stop_reason "pause_turn"); resume it instead of stopping silently.
        for (let turn = 0; turn < 3; turn++) {
          stream = anthropic().messages.stream({ model: MODEL, max_tokens: MAX_OUTPUT_TOKENS, system, messages: convo, tools }, { signal: deadline });
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              sent = true;
              push(ev.delta.text);
            }
          }
          result = await stream.finalMessage();
          blocks.push(...result.content);
          if (result.stop_reason !== "pause_turn") break;
          convo = [...convo, { role: "assistant", content: result.content }];
        }
        if (!sent) throw new Error(`empty reply (${result?.stop_reason})`);
        if (result.stop_reason === "max_tokens") {
          push("\n\n(ran out of room there, say keep going)");
        }
        const citations = Array.from(
          new Map(
            blocks
              .flatMap((block) => (block.type === "text" ? block.citations ?? [] : []))
              .filter((citation) => citation.type === "web_search_result_location" && citation.url && !full.includes(citation.url))
              .map((citation) => [citation.url, citation])
          ).values()
        ).slice(0, 5);
        if (citations.length) {
          push(`\n\nsources:\n${citations.map((citation) => `${citation.title ? `${citation.title}: ` : ""}${citation.url}`).join("\n")}`);
        }
      } catch (e) {
        console.error(e?.message); // log the reason only, never the chat
        push(`${sent ? "\n\n" : ""}${FAILED_REPLY}`);
      } finally {
        try { controller.close(); } catch {}
        finish();
      }
    },
    cancel() {
      stream?.abort(); // stop paying for tokens if the person closes the tab
    },
  });

  // Log the turn after the reply ends. after() keeps the serverless function alive until this finishes;
  // before, Vercel could freeze it the moment the stream closed and the row never got written.
  after(async () => {
    await finished;
    if (!hasDb()) return;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await withTimeout(async (sql) => {
          await ensureTable();
          await sql`
            INSERT INTO chat_logs (session_id, ip, country, region, city, user_agent, question, answer, model)
            VALUES (${sessionId}, ${m.ip}, ${m.country}, ${m.region}, ${m.city}, ${m.ua}, ${`${image && imageIdx === clean.length - 1 ? "[image] " : ""}${question}`.slice(0, MAX_INPUT_CHARS)}, ${full}, ${MODEL});
          `;
        });
        return;
      } catch (e) {
        console.error(`chat log failed (attempt ${attempt}): ${e?.message}`);
        if (attempt === 1) await new Promise((r) => setTimeout(r, 1500));
      }
    }
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
