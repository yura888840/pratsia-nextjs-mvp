import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { gatewaySubject } from "../core/http/gateway-subject.js";
import { POST as chat } from "../app/api/chat/route.js";
import { POST as ai } from "../app/ai/route.js";
import { matchCandidates } from "../employer/server/matching.js";

function request(ip = "192.0.2.1") {
  return new Request("http://localhost/ai", {
    method: "POST", body: JSON.stringify({ action: "start" }),
    headers: { "Content-Type": "application/json", "x-real-ip": ip, "x-rate-limit-subject": "spoof" },
  });
}

test("public requests use a trusted edge address only when enabled", () => {
  assert.equal(gatewaySubject(request(), {}), "guest");
  const env = { TRUST_PROXY_REAL_IP: "1" };
  assert.equal(gatewaySubject(request(), env), "ip:192.0.2.1");
  assert.equal(gatewaySubject(request("not-an-ip"), env), "guest");
});

test("chat, AI and matching propagate 429 and Retry-After using server-side subjects", async t => {
  const identities = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    identities.push(options.headers["X-Rate-Limit-Subject"]);
    return Response.json({}, { status: 429, headers: { "Retry-After": "17" } });
  });
  const env = {
    API_GATEWAY: "http://localhost:8765", API_GATEWAY_TOKEN: "x".repeat(32),
    TRUST_PROXY_REAL_IP: "1", MATCHING_VACANCY_MAP: '{"job":42}',
  };
  for (const [k, v] of Object.entries(env)) {
    const saved = process.env[k];
    t.after(() => { if (saved === undefined) delete process.env[k]; else process.env[k] = saved; });
    process.env[k] = v;
  }
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE jobs(id TEXT, owner_id TEXT); INSERT INTO jobs VALUES ('job','boss')");
  const owner = { userId: "boss", accountType: "employer" };
  for (const res of [await chat(request()), await ai(request()), await chat(request("192.0.2.2")),
    await matchCandidates(owner, { jobId: "job" }, db, env)]) {
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("retry-after"), "17");
    assert.deepEqual(await res.json(), { error: "rate_limit_exceeded", retryAfter: 17 });
  }
  for (const identity of identities) assert.match(identity, /^[a-f0-9]{64}$/);
  assert.equal(identities[0], identities[1]);
  assert.equal(new Set(identities).size, 3);
});
