import { categoryFor, articlePath } from "../common/articles/categories.js";
import { getSqlite } from "../core/db/connection.js";
import { siteOrigin } from "../common/seo.js";
export const dynamic = "force-dynamic";
export default function sitemap() {
  const origin = siteOrigin();
  const jobs = getSqlite()
    .prepare(
      "SELECT id FROM jobs WHERE status='active' AND moderation_status='approved' AND expires_at>? ORDER BY created_at DESC LIMIT 10000",
    )
    .all(new Date().toISOString());
  const articles = getSqlite()
    .prepare("SELECT category, slug, updated_at FROM articles WHERE published_at IS NOT NULL")
    .all().filter(row => categoryFor(row.category));
  const sections = new Set(articles.map(row => row.category));
  return [
    { url: origin },
    ...(articles.length ? [{ url: origin + "/articles" }] : []),
    ...Array.from(sections, slug => ({ url: origin + "/articles/" + slug })),
    ...articles.map(row => ({ url: origin + articlePath(row), lastModified: row.updated_at })),
    ...jobs.map((job) => ({ url: origin + "/jobs/" + job.id })),
  ];
}
