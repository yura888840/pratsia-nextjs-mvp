import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { POST } from "../app/ai/route.js";
import { gateway } from "../api-gateway/src/gateway.js";
import { config } from "../api-gateway/src/config.js";

function post(body, type = "application/json") {
  return POST(new Request("https://pratsia.com.ua/ai", {
    method: "POST", headers: { "content-type": type, cookie: "secret=1", authorization: "Bearer client" }, body,
  }));
}

test("POST /ai forwards JSON and status over the gateway, without credentials or routing overrides", async t => {
  async function listen(server) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => { server.close(); server.closeAllConnections(); });
    return "http://127.0.0.1:" + server.address().port;
  }
  const seen = [];
  const target = await listen(createServer(async (req, res) => {
    let raw = "";
    req.setEncoding("utf8");
    for await (const chunk of req) raw += chunk;
    seen.push([req.method, req.url, req.headers.authorization, req.headers.cookie, JSON.parse(raw)]);
    res.writeHead(seen.length === 1 ? 201 : 422, { "content-type": "application/json", "set-cookie": "private=true" });
    res.end(JSON.stringify({ received: JSON.parse(raw) }));
  }));
  const token = "z".repeat(32);
  const base = await listen(gateway(config({ API_GATEWAY_TOKEN: token, AI_UPSTREAM_URL: target + "/v2/predict" }), () => {}));
  for (const [name, value] of Object.entries({ API_GATEWAY_TOKEN: token, API_GATEWAY: base })) {
    const original = process.env[name];
    t.after(() => { if (original === undefined) delete process.env[name]; else process.env[name] = original; });
    process.env[name] = value;
  }
  const body = { prompt: "Привіт", url: "https://ignored.invalid", options: [1, false] };
  for (const status of [201, 422]) {
    const response = await post(JSON.stringify(body));
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { received: body });
    assert.equal(response.headers.get("set-cookie"), null);
    assert.deepEqual(seen.at(-1), ["POST", "/v2/predict", undefined, undefined, body]);
  }
  assert.equal(seen.length, 2);
});

test("POST /ai rejects malformed, oversized and non-JSON input before forwarding", async t => {
  const spy = t.mock.method(globalThis, "fetch");
  assert.equal((await post("{")).status, 400);
  assert.equal((await post(JSON.stringify("a".repeat(65536)))).status, 413);
  assert.equal((await post("text", "text/plain")).status, 415);
  assert.equal(spy.mock.callCount(), 0);
});
