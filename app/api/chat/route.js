import Anthropic from "@anthropic-ai/sdk";
import { PERSONA } from "../../../lib/persona";
import { MAX_ANSWER_CHARS, MAX_HISTORY_MESSAGES, MAX_INPUT_CHARS, MAX_OUTPUT_TOKENS } from "../../../lib/limits";
import { samatrackerContext } from "../../../lib/samatracker";
import { ensureTable, hasDb, withTimeout } from "../../../lib/db";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the server env, never sent to the browser
const MODEL = "claude-sonnet-5-5";
export const maxDuration = 120; // seconds; long replies with web search outlast the default function timeout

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

  let messages, sessionId = "unknown";
  try {
    const body = await req.json();
    messages = body.messages;
    if (typeof body.sessionId === "string" && body.sessionId.trim()) {
      sessionId = body.sessionId.trim().slice(0, 64);
    }
  } catch {
    return new Response("bad request", { status: 400 });
  }

  // Only pass plain user/assistant text through, so the page can't inject a system prompt or other content types.
  const clean = (Array.isArray(messages) ? messages : [])
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_INPUT_CHARS) }));
  // Trimming the history can leave Sam's reply first, which the API rejects. Drop it so long chats keep working.
  if (clean[0]?.role === "assistant") clean.shift();
  if (clean[0]?.role !== "user" || clean.at(-1).role !== "user") {
    return new Response("bad request", { status: 400 });
  }
  const question = clean.at(-1).content;
  const m = meta(req);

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

  const body = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      let sent = false;
      let full = "";
      try {
        let convo = clean;
        const blocks = [];
        let result;
        // Web search can pause a turn midway (stop_reason "pause_turn"); resume it instead of stopping silently.
        for (let turn = 0; turn < 3; turn++) {
          stream = client.messages.stream({ model: MODEL, max_tokens: MAX_OUTPUT_TOKENS, system, messages: convo, tools });
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              sent = true;
              full += ev.delta.text;
              controller.enqueue(enc.encode(ev.delta.text));
            }
          }
          result = await stream.finalMessage();
          blocks.push(...result.content);
          if (result.stop_reason !== "pause_turn") break;
          convo = [...convo, { role: "assistant", content: result.content }];
        }
        if (!sent) throw new Error(`empty reply (${result?.stop_reason})`);
        if (result.stop_reason === "max_tokens") {
          const note = "\n\n(ran out of room there, say keep going)";
          full += note;
          controller.enqueue(enc.encode(note));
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
          const refs = `\n\nsources:\n${citations.map((citation) => `${citation.title ? `${citation.title}: ` : ""}${citation.url}`).join("\n")}`;
          full += refs;
          controller.enqueue(enc.encode(refs));
        }
      } catch (e) {
        console.error(e?.message); // log the reason only, never the chat
        const fallback = "my brain lagged harder than ultimate online. try again";
        full += `${sent ? "\n\n" : ""}${fallback}`;
        controller.enqueue(enc.encode(`${sent ? "\n\n" : ""}${fallback}`));
      }
      controller.close();
      // Best-effort logging: chat must work even if the DB is missing or down.
      // One retry, since serverless cold starts sometimes eat the first connection.
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          if (hasDb()) {
            await withTimeout(async (sql) => {
              await ensureTable();
              await sql`
              INSERT INTO chat_logs (session_id, ip, country, region, city, user_agent, question, answer, model)
              VALUES (${sessionId}, ${m.ip}, ${m.country}, ${m.region}, ${m.city}, ${m.ua}, ${question.slice(0, MAX_INPUT_CHARS)}, ${full.slice(0, MAX_ANSWER_CHARS)}, ${MODEL});
            `;
            });
          }
          break;
        } catch (e) {
          console.error(`chat log failed (attempt ${attempt}): ${e?.message}`);
          if (attempt === 2) break;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    },
    cancel() {
      stream?.abort(); // stop paying for tokens if the person closes the tab
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
