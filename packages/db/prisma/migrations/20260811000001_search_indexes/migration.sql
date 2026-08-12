-- PRD_1.md Bagian 4: PostgreSQL FTS untuk ranking utama + pg_trgm untuk fallback fuzzy typo-tolerance.
-- Prisma schema tidak memodelkan generated tsvector column secara native, jadi ditulis manual di sini.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE "products"
  ADD COLUMN "search_vector" tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('indonesian', coalesce("name", '')), 'A') ||
    setweight(to_tsvector('indonesian', coalesce(regexp_replace(coalesce("description_html", ''), '<[^>]+>', ' ', 'g'), '')), 'B')
  ) STORED;

CREATE INDEX "products_search_vector_idx" ON "products" USING GIN ("search_vector");
CREATE INDEX "products_name_trgm_idx" ON "products" USING GIN ("name" gin_trgm_ops);
