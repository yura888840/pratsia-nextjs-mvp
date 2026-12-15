import { cache } from "react";
import { notFound } from "next/navigation";
import { getSqlite } from "../../../../core/db/connection.js";
import { siteOrigin } from "../../../../common/seo.js";
import { translate as t, formatDate } from "../../../../common/i18n/index.js";
import {
  articlePath,
  categories,
  categoryFor,
} from "../../../../common/articles/categories.js";
import "../../../../common/articles/styles.css";

export const dynamic = "force-dynamic";
const resolvePage = cache((category, slug, extra) => {
  const current = categoryFor(category);
  if (extra || (category && !current)) notFound();
  const db = getSqlite();
  if (slug) {
    const article = db
      .prepare(
        "SELECT * FROM articles WHERE category=? AND slug=? AND published_at IS NOT NULL",
      )
      .get(category, slug);
    if (!article) notFound();
    const related = db
      .prepare(
        `SELECT category, slug, title FROM articles
         WHERE category=? AND published_at IS NOT NULL AND slug<>?
         ORDER BY published_at DESC, slug LIMIT 3`,
      )
      .all(category, slug);
    return {
      related,
      current,
      article,
      title: article.title,
      description: article.description,
      path: articlePath(article),
    };
  }
  const rows = db
    .prepare(
      `SELECT category,slug,title,description,published_at FROM articles
 WHERE published_at IS NOT NULL AND (? IS NULL OR category=?) ORDER BY published_at DESC, slug`,
    )
    .all(category ?? null, category ?? null)
    .filter((row) => categoryFor(row.category));
  return {
    current,
    rows,
    title: current?.label ?? t("articles.blog"),
    description: current?.description ?? t("articles.intro"),
    path: category ? "/articles/" + category : "/articles",
  };
});

export async function generateMetadata({ params }) {
  const { title, description, path, article, rows } = resolvePage(
    ...((await params).parts ?? []),
  );
  const url = siteOrigin() + path;
  return {
    title: title + " — " + t("brand.name"),
    description,
    alternates: { canonical: url },
    robots: rows?.length === 0 ? { index: false, follow: true } : undefined,
    openGraph: {
      url,
      title,
      description,
      ...(article
        ? {
            type: "article",
            publishedTime: article.published_at,
            modifiedTime: article.updated_at,
          }
        : { type: "website" }),
    },
  };
}

export default async function Articles({ params }) {
  const { title, description, article, current, rows, path, related } = resolvePage(
    ...((await params).parts ?? []),
  );
  return (
    <main className="stories">
      <nav>
        <a href="/">{t("brand.logo")}</a> /{" "}
        <a href="/articles">{t("articles.name")}</a>
        {current && (
          <>
            {" "}
            / <a href={"/articles/" + current.slug}>{current.label}</a>
          </>
        )}
      </nav>
      <h1>{title}</h1>
      {article ? (
        <article>
          <time dateTime={article.published_at}>
            {formatDate(article.published_at)}
          </time>
          <div
            className="story-body"
            dangerouslySetInnerHTML={{ __html: article.html }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "Article",
                headline: title,
                description: article.description,
                datePublished: article.published_at,
                dateModified: article.updated_at,
                articleSection: current.label,
                mainEntityOfPage: siteOrigin() + path,
                inLanguage: "uk",
              }).replace(/</g, "\\u003c"),
            }}
          />
          {related.length > 0 && (
            <aside className="story-card">
              <h2>{t("articles.related")}</h2>
              <ul>
                {related.map((item) => (
                  <li key={item.slug}>
                    <a href={articlePath(item)}>{item.title}</a>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </article>
      ) : (
        <>
          <p>{description}</p>
          <nav className="story-actions" aria-label={t("articles.topics")}>
            {[{ slug: "", label: t("articles.all") }, ...categories].map(
              (c) => (
                <a
                  key={c.slug}
                  aria-current={
                    (current?.slug ?? "") === c.slug ? "page" : undefined
                  }
                  href={c.slug ? "/articles/" + c.slug : "/articles"}
                >
                  {c.label}
                </a>
              ),
            )}
          </nav>
          {!rows.length && <p>{t("articles.empty")}</p>}
          {rows.map((row) => (
            <article className="story-card" key={row.slug}>
              <small>
                <a href={"/articles/" + row.category}>
                  {categoryFor(row.category).label}
                </a>{" "}
                ·{" "}
                {formatDate(row.published_at)}
              </small>
              <h2>
                <a href={articlePath(row)}>{row.title}</a>
              </h2>
              <p>{row.description}</p>
            </article>
          ))}
        </>
      )}
    </main>
  );
}
