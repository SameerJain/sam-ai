import Anthropic from "@anthropic-ai/sdk";
import { PERSONA } from "../../../lib/persona";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

export async function POST(req) {
  const { messages } = await req.json();
  // Only pass plain user/assistant text through, so the page can't inject a system prompt.
  const clean = (Array.isArray(messages) ? messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-30)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (clean.at(-1)?.role !== "user") return new Response("bad request", { status: 400 });

  const stream = client.messages.stream({
    model: "claude-haiku-5-5",
    max_tokens: 1024,
    system: PERSONA,
    messages: clean,
  });

  const body = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            controller.enqueue(enc.encode(ev.delta.text));
          }
        }
      } catch (e) {
        console.error(e);
        controller.enqueue(enc.encode("\n\nmy brain lagged harder than ultimate online. try again"));
      }
      controller.close();
    },
  });

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
