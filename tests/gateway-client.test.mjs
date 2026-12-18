import test from "node:test";
import assert from "node:assert/strict";
import { gatewayClient } from "../core/http/gateway.js";

const env = { API_GATEWAY: "http://localhost:8080/", API_GATEWAY_TOKEN: "x".repeat(32) };

test("all proxy.json endpoints share the configured origin", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url.href);
    assert.equal(options.headers.Authorization, "Bearer " + env.API_GATEWAY_TOKEN);
    assert.equal(options.redirect, "error");
    return Response.json({ ok: true });
  });
  const client = gatewayClient({ ...env, API_GATEWAY_CHAT_URL: "https://old.invalid/chat" });
  for (const name of ["CHAT_API_ENDPOINT", "MATCHING_ENDPOINT", "AI_ENDPOINT"]) {
    assert.equal((await client.post(name, {})).status, 200);
  }
  assert.deepEqual(calls, ["chat", "matching", "ai"].map(n => env.API_GATEWAY + n));
});

test("reject path overrides, invalid URLs, frontend loops and partial legacy config", async t => {
  const spy = t.mock.method(globalThis, "fetch");
  for (const operation of ["unknown", "__proto__", "//other.invalid", "../chat", "chat?override", "https://other.invalid"]) {
    await assert.rejects(gatewayClient(env).post(operation, {}));
  }
  for (const origin of ["http://localhost:8080/chat", "ftp://localhost", "http://user@localhost"]) {
    assert.throws(() => gatewayClient({ ...env, API_GATEWAY: origin }));
  }
  assert.throws(() => gatewayClient({ ...env, PRATSIA_ORIGIN: "http://localhost:8080" }));
  assert.throws(() => gatewayClient({ API_GATEWAY_CHAT_URL: "http://localhost:8080/chat" }));
  assert.equal(gatewayClient({}), null);
  assert.equal(spy.mock.callCount(), 0);
});
