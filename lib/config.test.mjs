import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionString, hasDb } from "./db.js";

const DB_KEYS = ["DATABASE_URL_POOLED", "POSTGRES_URL", "DATABASE_URL"];
function withEnv(patch, fn) {
  const saved = Object.fromEntries(DB_KEYS.map((k) => [k, process.env[k]]));
  for (const k of DB_KEYS) delete process.env[k];
  Object.assign(process.env, patch);
  try { return fn(); } finally {
    for (const k of DB_KEYS) {
      if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
    }
  }
}

test("no database env means chat logging is off, not a crash", () => {
  withEnv({}, () => {
    assert.equal(connectionString(), null);
    assert.equal(hasDb(), false);
  });
});

test("pooled URL wins over the plain one", () => {
  withEnv({ DATABASE_URL: "postgres://plain", DATABASE_URL_POOLED: "postgres://pooled" }, () => {
    assert.equal(connectionString(), "postgres://pooled");
    assert.equal(hasDb(), true);
  });
});

test("prisma accelerated URLs are refused, not handed to the driver", () => {
  withEnv({ DATABASE_URL: "prisma+postgres://accelerate" }, () => {
    assert.equal(connectionString(), null);
    assert.equal(hasDb(), false);
  });
});

// persona.js reads the env at import; a unique query re-evaluates it per case.
async function personaWith(value) {
  const saved = process.env.SAM_PERSONA;
  if (value === undefined) delete process.env.SAM_PERSONA; else process.env.SAM_PERSONA = value;
  try {
    const { PERSONA } = await import(`./persona.js?case=${encodeURIComponent(value ?? "unset")}`);
    return PERSONA;
  } finally {
    if (saved === undefined) delete process.env.SAM_PERSONA; else process.env.SAM_PERSONA = saved;
  }
}

test("persona is unset without SAM_PERSONA (route answers 503)", async () => {
  assert.ok(!(await personaWith("")));
  assert.ok(!(await personaWith(undefined)));
});

test("persona combines the private rules with smash knowledge", async () => {
  const persona = await personaWith("rules");
  assert.ok(persona.startsWith("rules\n\n"));
  assert.match(persona, /Smash/);
});
