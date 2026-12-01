import Anthropic from "@anthropic-ai/sdk";
import { PERSONA } from "../../../lib/persona";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the server env, never sent to the browser

export async function POST(req) {
  // Only accept calls from this site's own page, so nobody can use the endpoint as a free API from elsewhere.
  const origin = URL.parse(req.headers.get("origin") ?? "");
  if (!origin || origin.host !== req.headers.get("host")) {
    return new Response("forbidden", { status: 403 });
  }

  let messages;
  try {
    ({ messages } = await req.json());
  } catch {
    return new Response("bad request", { status: 400 });
  }

  // Only pass plain user/assistant text through, so the page can't inject a system prompt or other content types.
  const clean = (Array.isArray(messages) ? messages : [])
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-30)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (clean[0]?.role !== "user" || clean.at(-1).role !== "user") {
    return new Response("bad request", { status: 400 });
  }

  const stream = client.messages.stream({
    model: "claude-sonnet-5-5",
    max_tokens: 1024,
    system: PERSONA,
    messages: clean,
  });

  const body = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      let sent = false;
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            sent = true;
            controller.enqueue(enc.encode(ev.delta.text));
          }
        }
      } catch (e) {
        console.error(e?.message); // log the reason only, never the chat
        controller.enqueue(enc.encode(`${sent ? "\n\n" : ""}my brain lagged harder than ultimate online. try again`));
      }
      controller.close();
    },
    cancel() {
      stream.abort(); // stop paying for tokens if the person closes the tab
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
