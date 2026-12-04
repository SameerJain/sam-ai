import { MAX_BODY_BYTES, MAX_HISTORY_MESSAGES, MAX_INPUT_CHARS } from "./limits.js";

// The page's request body for a chat: the newest messages, capped like the server caps them.
// Only the newest message that had a picture carries it, so follow-ups can still see it; older ones say there was one, so the chat still reads in order.
// The note says Sam already saw it, or Claude decides the picture never arrived and takes back its earlier answer.
// Drops the oldest messages until the JSON fits the server's body cap, so long chats never get a 413.
export function chatBody(history, sessionId) {
  const trimmed = history.slice(-MAX_HISTORY_MESSAGES);
  let pic = -1;
  for (let i = trimmed.length - 1; i >= 0; i--) if (trimmed[i].image) { pic = i; break; }
  const messages = trimmed.map((m, i) =>
    !m.image ? { role: m.role, content: m.content.slice(0, MAX_INPUT_CHARS) }
    : i === pic ? { role: m.role, content: m.content.slice(0, MAX_INPUT_CHARS), image: { type: "base64", media_type: "image/jpeg", data: m.image.split(",")[1] } }
    : { role: m.role, content: `[sent a picture here. you saw it and answered it already. it isn't attached again, so ask them to resend it if you need a detail you didn't mention] ${m.content}`.slice(0, MAX_INPUT_CHARS) }
  );
  const enc = new TextEncoder();
  let body = JSON.stringify({ messages, sessionId });
  while (enc.encode(body).length > MAX_BODY_BYTES && messages.length > 1) {
    messages.shift();
    body = JSON.stringify({ messages, sessionId });
  }
  return body;
}
