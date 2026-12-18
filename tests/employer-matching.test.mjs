import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { once } from "node:events";
import { matchCandidates } from "../employer/server/matching.js";

const owner = { userId: "owner", accountType: "employer" };
const input = { jobId: "local-job", top: 2, vacancy_id: 999 };
const env = { API_GATEWAY_TOKEN: "x".repeat(32), MATCHING_VACANCY_MAP: '{"local-job":42}' };

function database(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE jobs(id TEXT,owner_id TEXT); INSERT INTO jobs VALUES ('local-job','owner')");
  return db;
}

test("matching requires employer ownership, a configured gateway and a known mapping", async t => {
  const db = database(t);
  for (const user of [null, { ...owner, isAdmin: true }, { ...owner, accountType: "candidate" }])
    assert.equal((await matchCandidates(user, input, db, {})).status, 403);
  assert.equal((await matchCandidates({ ...owner, userId: "other" }, input, db, {})).status, 404);
  assert.equal((await matchCandidates(owner, input, db, {})).status, 503);
  assert.equal((await matchCandidates(owner, { ...input, top: 1001 }, db, {})).status, 400);
  assert.equal((await matchCandidates(owner, input, db, {
    ...env, API_GATEWAY_MATCHING_URL: "http://localhost/internal/matching/v1/matches", MATCHING_VACANCY_MAP: "{}",
  })).status, 409);
});

test("matching uses server mapping and projects only CV IDs and scores", async t => {
  const db = database(t);
  const seen = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    seen.push([req.url, req.headers.authorization, JSON.parse(body)]);
    res.end(JSON.stringify({ data: { vacancy_id: 42, evaluated: 5,
      matches: [{ CVID: 7, Score: 95, extra: "private" }] } }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  const result = await matchCandidates(owner, input, db, {
    ...env, API_GATEWAY_MATCHING_URL: "http://127.0.0.1:" + server.address().port + "/internal/matching/v1/matches",
  });
  assert.deepEqual(seen, [["/internal/matching/v1/matches", "Bearer " + env.API_GATEWAY_TOKEN,
    { vacancy_id: 42, top: 2 }]]);
  assert.deepEqual(await result.json(), { jobId: "local-job", evaluated: 5, matches: [{ cvId: 7, score: 95 }] });
});
