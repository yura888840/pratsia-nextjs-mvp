import { notFound } from "next/navigation";
import { getCurrentUser } from "../../../../core/auth/session.js";
import { workflowRole } from "../../../../core/auth/permissions.js";
import { getSqlite } from "../../../../core/db/connection.js";
import { Editor } from "../../../../admin/articles/editor.jsx";
import { translate as t } from "../../../../common/i18n/index.js";
import {
  articlePath,
  categoryFor,
} from "../../../../common/articles/categories.js";
import "../../../../common/articles/styles.css";

export const metadata = { robots: { index: false, follow: false } };
export default async function ArticlesAdmin({ searchParams }) {
  if (workflowRole(await getCurrentUser()) !== "admin") notFound();
  const { edit } = await searchParams;
  const db = getSqlite();
  const article =
    typeof edit === "string" && edit !== "new"
      ? db.prepare("SELECT * FROM articles WHERE id=?").get(edit)
      : null;
  if (edit !== undefined && edit !== "new" && !article) notFound();
  return (
    <main className="stories">
      <nav>
        <a href="/admin">{t("app.platform.moderatsiya")}</a> /{" "}
        <a href="/admin/articles">{t("articles.name")}</a>
      </nav>
      <h1>
        {t(article ? "articles.edit" : edit ? "articles.new" : "articles.name")}
      </h1>
      {edit ? (
        <Editor key={edit} article={article ? {...article} : null} />
      ) : (
        <>
          <div className="story-actions">
            <a className="primary" href="?edit=new">
              {t("articles.new")}
            </a>
            <a href="/articles">{t("articles.viewAll")}</a>
          </div>
          {db
            .prepare(
              "SELECT id,title,category,slug,published_at FROM articles ORDER BY updated_at DESC",
            )
            .all()
            .map((row) => (
              <div key={row.id} className="story-card">
                <small>
                  {categoryFor(row.category)?.label} ·{" "}
                  {t(row.published_at ? "articles.live" : "articles.draft")}
                </small>
                <h2>
                  <a href={"?edit=" + row.id}>{row.title}</a>
                </h2>
                {row.published_at && (
                  <a href={articlePath(row)}>{t("articles.view")}</a>
                )}
              </div>
            ))}
        </>
      )}
    </main>
  );
}
