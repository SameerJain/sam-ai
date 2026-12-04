import test from "node:test";
import assert from "node:assert/strict";
import { rateLimiter } from "./ratelimit.js";

test("allows up to max, then blocks that key only", () => {
  const limited = rateLimiter(2, 50);
  assert.equal(limited("a"), false);
  assert.equal(limited("a"), false);
  assert.equal(limited("a"), true);
  assert.equal(limited("b"), false);
});

test("starts a fresh window after it expires", async () => {
  const limited = rateLimiter(1, 20);
  assert.equal(limited("a"), false);
  assert.equal(limited("a"), true);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(limited("a"), false);
});
