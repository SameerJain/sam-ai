import { MAX_BODY_BYTES, MAX_HISTORY_MESSAGES, MAX_INPUT_CHARS } from "./limits.js";

// The page's request body for a chat: the newest messages, capped like the server caps them.
// Only the newest message carries its picture; older ones say there was one, so the chat still reads in order.
// Drops the oldest messages until the JSON fits the server's body cap, so long chats never get a 413.
export function chatBody(history, sessionId) {
  const messages = history.slice(-MAX_HISTORY_MESSAGES).map((m, i, all) =>
    !m.image ? { role: m.role, content: m.content.slice(0, MAX_INPUT_CHARS) }
    : i === all.length - 1 ? { role: m.role, content: m.content.slice(0, MAX_INPUT_CHARS), image: { type: "base64", media_type: "image/jpeg", data: m.image.split(",")[1] } }
    : { role: m.role, content: `[sent a picture] ${m.content}`.slice(0, MAX_INPUT_CHARS) }
  );
  const enc = new TextEncoder();
  let body = JSON.stringify({ messages, sessionId });
  while (enc.encode(body).length > MAX_BODY_BYTES && messages.length > 1) {
    messages.shift();
    body = JSON.stringify({ messages, sessionId });
  }
  return body;
}
