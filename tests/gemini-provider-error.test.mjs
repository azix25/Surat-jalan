import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { safeGeminiProviderMessage } from "../supabase/functions/_shared/gemini-provider-error.mjs";

test("invalid Gemini API key returns a safe operator-facing message", () => {
  const result = safeGeminiProviderMessage(
    400,
    JSON.stringify({ error: { message: "API key not valid: synthetic-secret-value" } })
  );
  assert.equal(result.status, 502);
  assert.match(result.error, /API Key Gemini tidak valid/);
  assert.doesNotMatch(result.error, /synthetic-secret-value/);
});

for (const status of [401, 403]) {
  test(`HTTP ${status} does not expose provider details`, () => {
    const result = safeGeminiProviderMessage(status, "synthetic provider detail");
    assert.equal(result.status, 502);
    assert.match(result.error, /Google menolak API Key/);
    assert.doesNotMatch(result.error, /synthetic provider detail/);
  });
}

test("HTTP 404 reports model availability without leaking the provider body", () => {
  const result = safeGeminiProviderMessage(404, "private model endpoint detail");
  assert.equal(result.status, 502);
  assert.match(result.error, /Model Gemini tidak ditemukan/);
  assert.doesNotMatch(result.error, /private model endpoint detail/);
});

test("HTTP 429 remains a quota response and is not disguised as a server failure", () => {
  const result = safeGeminiProviderMessage(429, "RESOURCE_EXHAUSTED synthetic detail");
  assert.equal(result.status, 429);
  assert.match(result.error, /Kuota atau batas permintaan Gemini/);
  assert.doesNotMatch(result.error, /RESOURCE_EXHAUSTED/);
});

for (const status of [500, 502, 503, 504]) {
  test(`HTTP ${status} maps to a generic Gemini service error`, () => {
    const result = safeGeminiProviderMessage(status, "synthetic upstream response");
    assert.equal(result.status, 503);
    assert.match(result.error, /Layanan Google Gemini sedang bermasalah/);
    assert.doesNotMatch(result.error, /synthetic upstream response/);
  });
}

test("unknown provider statuses return a generic safe error", () => {
  const result = safeGeminiProviderMessage(418, "synthetic private response");
  assert.equal(result.status, 502);
  assert.match(result.error, /Gemini menolak permintaan/);
  assert.doesNotMatch(result.error, /synthetic private response/);
});

test("dokumen-ai imports and uses the shared safe provider mapper", async () => {
  const source = await readFile(
    new URL("../supabase/functions/dokumen-ai/index.ts", import.meta.url),
    "utf8"
  );
  assert.match(
    source,
    /import \{ safeGeminiProviderMessage \} from "\.\.\/_shared\/gemini-provider-error\.mjs";/
  );
  assert.match(source, /safeGeminiProviderMessage\(status, errorMessage\)/);
  assert.doesNotMatch(source, /function safeProviderMessage\(/);
});
