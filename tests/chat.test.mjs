import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/chat/route.js";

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
