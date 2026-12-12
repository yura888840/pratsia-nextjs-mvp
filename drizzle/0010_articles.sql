CREATE TABLE articles (
 id TEXT PRIMARY KEY NOT NULL,
 category TEXT NOT NULL,
 slug TEXT NOT NULL UNIQUE,
 title TEXT NOT NULL,
 description TEXT NOT NULL,
 html TEXT NOT NULL,
 published_at TEXT,
 updated_at TEXT NOT NULL
);
CREATE INDEX articles_public ON articles(category, published_at DESC) WHERE published_at IS NOT NULL;
