import test from "node:test";
import assert from "node:assert/strict";
import { rateLimiter } from "./ratelimit.js";

test("allows up to max, then blocks that key only", () => {
  const limited = rateLimiter(2, 60_000);
  assert.equal(limited("a"), false);
  assert.equal(limited("a"), false);
  assert.equal(limited("a"), true);
  assert.equal(limited("b"), false);
});

test("starts a fresh window after it expires", async () => {
  const limited = rateLimiter(1, 300);
  assert.equal(limited("a"), false);
  assert.equal(limited("a"), true);
  await new Promise((r) => setTimeout(r, 350));
  assert.equal(limited("a"), false);
});
