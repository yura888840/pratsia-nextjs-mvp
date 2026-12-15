import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { categories, categoryFor } from "../common/articles/categories.js";
import { cleanArticle } from "../admin/server/articles.js";

test("guides are editable and a conflicting draft stays private", (t) => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync("drizzle/0010_articles.sql", "utf8"));
  const guides = readFileSync("drizzle/0011_article_guides.sql", "utf8");
  db.exec(guides);
  const rows = db.prepare("SELECT * FROM articles").all();
  assert.equal(rows.length, 8);
  assert.equal(new Set(categories.map(c => c.description)).size, categories.length);
  for (const row of rows) {
    assert.ok(categoryFor(row.category)?.description);
    assert.ok(Date.parse(row.published_at));
    assert.match(row.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(row.title.length <= 180 && row.description.length <= 320);
    assert.equal(cleanArticle(row.html), row.html);
  }
  db.exec("DELETE FROM articles");
  db.prepare("INSERT INTO articles VALUES ('original','search',?,'Draft','Summary','Body',NULL,'2026-01-01')").run(rows[0].slug);
  db.exec(guides);
  assert.equal(db.prepare("SELECT count(*) AS n FROM articles").get().n, 8);
  const draft = db.prepare("SELECT * FROM articles WHERE id='original'").get();
  assert.equal(draft.published_at, null);
  assert.equal(draft.title, "Draft");
});
