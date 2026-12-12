import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { cleanArticle, writeArticle } from "../admin/server/articles.js";

test("article markup retains formatting and removes unsafe content", () => {
  const html = cleanArticle(
    '<h1>Title</h1><p style="font-weight:bold;position:fixed" onclick="bad()">Body</p><script>bad()</script><a href="javascript:bad()">Link</a>',
  );
  assert.equal(
    html,
    '<h2>Title</h2><p style="font-weight:bold">Body</p><a>Link</a>',
  );
});

test("article commands check the moderator again, enforce slugs, and unpublish", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(
    "CREATE TABLE accounts(id TEXT, role TEXT, email_verified_at TEXT); INSERT INTO accounts VALUES('1','admin',NULL)",
  );
  db.exec(readFileSync("drizzle/0010_articles.sql", "utf8"));
  const save = {
    action: "save",
    title: "Test",
    category: "resume",
    slug: "test",
    description: "Summary",
    html: "<b>Body</b>",
    published: false,
  };
  const write = (changes = {}) =>
    writeArticle(db, "1", { ...save, ...changes });
  assert.equal(write(), 403);
  db.exec("UPDATE accounts SET email_verified_at='verified'");
  assert.equal(write({ category: "missing" }), 400);
  assert.equal(write({ html: "<br>" }), 400);
  assert.equal(write(), 201);
  assert.equal(write(), 409);
  const read = () => db.prepare("SELECT * FROM articles").get();
  const { id, published_at } = read();
  assert.equal(published_at, null);
  assert.equal(write({ id, published: true }), 200);
  assert.ok(read().published_at);
  assert.equal(write({ id }), 200);
  assert.equal(read().published_at, null);
  assert.equal(write({ id, action: "delete" }), 200);
  assert.equal(read(), undefined);
});
