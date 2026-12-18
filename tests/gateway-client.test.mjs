import test from "node:test";
import assert from "node:assert/strict";
import { gatewayClient } from "../core/http/gateway.js";

const env = { API_GATEWAY_ORIGIN: "http://localhost:8080/", API_GATEWAY_TOKEN: "x".repeat(32) };

test("one gateway origin for all operations, including new ones", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url.href);
    assert.equal(options.headers.Authorization, "Bearer " + env.API_GATEWAY_TOKEN);
    assert.equal(options.redirect, "error");
    return Response.json({ ok: true });
  });
  const client = gatewayClient({ ...env, API_GATEWAY_CHAT_URL: "https://old.invalid/chat" });
  for (const name of ["chat", "matchCandidates", "futureOperation"]) {
    assert.equal((await client.post(name, {})).status, 200);
  }
  assert.deepEqual(calls, ["chat", "matchCandidates", "futureOperation"].map(n => env.API_GATEWAY_ORIGIN + n));
});

test("reject path overrides, invalid URLs, frontend loops and partial legacy config", async t => {
  const spy = t.mock.method(globalThis, "fetch");
  for (const operation of ["//other.invalid", "../chat", "chat?override", "https://other.invalid"]) {
    await assert.rejects(gatewayClient(env).post(operation, {}));
  }
  for (const origin of ["http://localhost:8080/chat", "ftp://localhost", "http://user@localhost"]) {
    assert.throws(() => gatewayClient({ ...env, API_GATEWAY_ORIGIN: origin }));
  }
  assert.throws(() => gatewayClient({ ...env, PRATSIA_ORIGIN: "http://localhost:8080" }));
  assert.throws(() => gatewayClient({ API_GATEWAY_CHAT_URL: "http://localhost:8080/chat" }));
  assert.equal(gatewayClient({}), null);
  assert.equal(spy.mock.callCount(), 0);
});
