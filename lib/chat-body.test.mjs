import test from "node:test";
import assert from "node:assert/strict";
import { chatBody } from "./chat-body.js";
import { MAX_BODY_BYTES, MAX_HISTORY_MESSAGES, MAX_IMAGE_CHARS, MAX_INPUT_CHARS } from "./limits.js";

const image = (data) => `data:image/jpeg;base64,${data}`;

test("keeps the newest picture and notes older ones", () => {
  const messages = JSON.parse(chatBody([
    { role: "user", content: "first", image: image("AAAA") },
    { role: "assistant", content: "reply" },
    { role: "user", content: "second", image: image("BBBB") },
  ])).messages;

  assert.equal(messages.length, 3);
  assert.equal(messages[0].image, undefined);
  assert.match(messages[0].content, /^\[sent a picture here\. you saw it .*\] first$/);
  assert.equal(messages[2].image.data, "BBBB");
});

test("keeps the newest picture when later messages have none", () => {
  const messages = JSON.parse(chatBody([
    { role: "user", content: "first", image: image("AAAA") },
    { role: "assistant", content: "reply" },
    { role: "user", content: "follow-up" },
  ])).messages;

  assert.equal(messages.length, 3);
  assert.equal(messages[0].image.data, "AAAA");
  assert.equal(messages[2].image, undefined);
  assert.equal(messages[2].content, "follow-up");
});

test("drops the oldest messages until the body fits", () => {
  // Control chars make JSON.stringify expand each message, so a max history + picture
  // crosses the cap the way a long real chat with an emoji-heavy reply can.
  const history = Array.from({ length: MAX_HISTORY_MESSAGES }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: "\u0000".repeat(MAX_INPUT_CHARS),
  }));
  history.at(-1).image = image("A".repeat(MAX_IMAGE_CHARS));

  const body = chatBody(history);
  assert.ok(new TextEncoder().encode(body).length <= MAX_BODY_BYTES);
  assert.ok(JSON.parse(body).messages.length < MAX_HISTORY_MESSAGES);
});
