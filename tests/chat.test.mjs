import { createServer } from "node:http";
import { once } from "node:events";
import test, { beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/chat/route.js";

import { gateway } from "../api-gateway/src/gateway.js";
import { config } from "../api-gateway/src/config.js";

const token = "t".repeat(32);
const saved = new Map(["NESTJS_CHAT_URL", "API_GATEWAY_ORIGIN", "API_GATEWAY_CHAT_URL", "API_GATEWAY_MATCHING_URL", "API_GATEWAY", "API_GATEWAY_TOKEN"].map(k => [k, process.env[k]]));
beforeEach(() => {
  for (const key of saved.keys()) delete process.env[key];
  process.env.API_GATEWAY_TOKEN = token;
});
afterEach(() => {
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function post(body) {
  return POST(new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

test("each chat starts fresh and accepts multiple messages under its ID", async () => {
  const start = async () => (await post({ action: "start" })).json();
  const { sessionId } = await start();
  assert.ok(sessionId);
  for (const message of ["Привіт", "Ти тут?"]) {
    const response = await post({ action: "message", sessionId, message });
    assert.deepEqual(await response.json(), { reply: "Это автоответчик. Я сплю. Скоро проснусь" });
  }
  assert.notEqual((await start()).sessionId, sessionId);
});

test("chat rejects invalid sessions, empty and oversized messages", async () => {
  const valid = { action: "message", sessionId: crypto.randomUUID(), message: "hello" };
  for (const patch of [{ sessionId: "" }, { message: " " }, { message: 1 }, { message: "x".repeat(2001) }]) {
    assert.equal((await post({ ...valid, ...patch })).status, 400);
  }
});

test("configured chat forwards both actions and filters extra fields", async t => {
  const calls = [];
  const sessionId = crypto.randomUUID();
  const server = createServer(async (req, res) => {
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    calls.push([req.method, req.url, body]);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(body.action === "start"
      ? { sessionId, internal: true }
      : { reply: "Вітаю!", internal: true }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const proxy = gateway(config({
    API_GATEWAY_TOKEN: token,
    NESTJS_CHAT_URL: "http://127.0.0.1:" + server.address().port + "/v1/chat",
  }), () => {});
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  t.after(() => proxy.close());
  process.env.API_GATEWAY = "http://127.0.0.1:" + proxy.address().port;

  assert.equal((await post({ action: "message" })).status, 400);
  const started = await post({ action: "start", extra: true });
  assert.deepEqual(await started.json(), { sessionId });
  const message = { action: "message", sessionId, message: "Привіт" };
  assert.deepEqual(await (await post({ ...message, extra: true })).json(), { reply: "Вітаю!" });
  assert.deepEqual(calls, [
    ["POST", "/v1/chat", { action: "start" }],
    ["POST", "/v1/chat", message],
  ]);
});

test("configured chat never substitutes a stub for upstream errors", async t => {
  process.env.API_GATEWAY = "https://gateway.example.invalid";
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response("private", { status: 500 }));
  const start = () => post({ action: "start" });
  assert.equal((await start()).status, 502);
  fetchMock.mock.mockImplementation(async () => Response.json({ sessionId: "invalid" }));
  assert.equal((await start()).status, 502);
  fetchMock.mock.mockImplementation(async () => { throw new Error("offline"); });
  assert.equal((await start()).status, 502);
});

test("an obsolete NestJS URL cannot bypass the gateway", async t => {
  process.env.NESTJS_CHAT_URL = "https://old.invalid";
  const spy = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  assert.equal((await post({ action: "start" })).status, 503);
  assert.equal(spy.mock.callCount(), 0);
});

test("configured chat requires credentials and propagates gateway timeouts", async t => {
  process.env.API_GATEWAY = "http://localhost:8080";
  const spy = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 504 }));
  assert.equal((await post({ action: "start" })).status, 504);
  delete process.env.API_GATEWAY_TOKEN;
  assert.equal((await post({ action: "start" })).status, 503);
  assert.equal(spy.mock.callCount(), 1);
});
