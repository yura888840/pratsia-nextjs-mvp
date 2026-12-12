import { randomUUID } from "node:crypto";
import { z } from "zod";
import sanitize from "sanitize-html";
import { categoryFor } from "../../common/articles/categories.js";
import { isVerifiedModerator } from "../../core/auth/permissions.js";

const text = (max) => z.string().trim().min(1).max(max);
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("delete"), id: z.string().uuid() }),
  z.object({
    action: z.literal("save"),
    id: z.string().uuid().optional(),
    category: text(80).refine((value) => !!categoryFor(value)),
    slug: text(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: text(180),
    description: text(320),
    html: text(500000),
    published: z.boolean(),
  }),
]);

export function cleanArticle(html) {
  return sanitize(html, {
    allowedTags:
      "p div br h2 h3 h4 h5 h6 blockquote strong b em i u s strike sub sup span ul ol li a table thead tbody tfoot tr td th hr pre code".split(
        " ",
      ),
    transformTags: { h1: "h2" },
    allowedAttributes: {
      a: ["href", "title"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
      ol: ["start"],
      "*": ["style"],
    },
    allowedStyles: {
      "*": {
        "font-weight": [/^(bold|[1-9]00)$/],
        "font-style": [/^italic$/],
        "text-decoration": [/^(underline|line-through)$/],
        "text-align": [/^(left|right|center|justify)$/],
        color: [/^#[a-f0-9]{3,8}$/i, /^rgb\(\d{1,3}, *\d{1,3}, *\d{1,3}\)$/i],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    nestingLimit: 50,
  });
}

export function writeArticle(db, userId, input) {
  const parsed = command.safeParse(input);
  if (!parsed.success) return 400;
  const data = parsed.data;
  const html = data.action === "save" ? cleanArticle(data.html) : null;
  if (
    html !== null &&
    !sanitize(html, { allowedTags: [] })
      .replace(/&nbsp;/g, "")
      .trim()
  )
    return 400;
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = applyCommand(db, userId, data, html);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function applyCommand(db, userId, data, html) {
  const account = db
    .prepare("SELECT role,email_verified_at FROM accounts WHERE id=?")
    .get(userId);
  if (!isVerifiedModerator(account)) return 403;
  if (data.action === "delete") {
    return db.prepare("DELETE FROM articles WHERE id=?").run(data.id).changes
      ? 200
      : 404;
  }
  const { id, category, slug, title, description, published } = data;
  const now = new Date().toISOString();
  if (
    db
      .prepare("SELECT 1 FROM articles WHERE slug=? AND id<>?")
      .get(slug, id ?? "")
  )
    return 409;
  const values = [
    category,
    slug,
    title,
    description,
    html,
    published ? now : null,
    now,
  ];
  if (id) {
    return db
      .prepare(
        `UPDATE articles SET category=?,slug=?,title=?,description=?,html=?,
 published_at=CASE WHEN ?=0 THEN NULL ELSE coalesce(published_at,?) END,updated_at=? WHERE id=?`,
      )
      .run(
        category,
        slug,
        title,
        description,
        html,
        Number(published),
        now,
        now,
        id,
      ).changes
      ? 200
      : 404;
  }
  db.prepare(
    "INSERT INTO articles(category,slug,title,description,html,published_at,updated_at,id) VALUES(?,?,?,?,?,?,?,?)",
  ).run(...values, randomUUID());
  return 201;
}
