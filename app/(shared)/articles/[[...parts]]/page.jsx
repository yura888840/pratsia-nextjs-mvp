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
    return {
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
 WHERE published_at IS NOT NULL AND (? IS NULL OR category=?) ORDER BY published_at DESC`,
    )
    .all(category ?? null, category ?? null)
    .filter((row) => categoryFor(row.category));
  return {
    current,
    rows,
    title: current?.label ?? t("articles.name"),
    description: t("articles.intro"),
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
  const { title, article, current, rows, path } = resolvePage(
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
        </article>
      ) : (
        <>
          <div className="story-actions">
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
          </div>
          {!rows.length && <p>{t("articles.empty")}</p>}
          {rows.map((row) => (
            <article className="story-card" key={row.slug}>
              <small>
                {categoryFor(row.category).label} ·{" "}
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
