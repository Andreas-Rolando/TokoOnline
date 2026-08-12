// Pencarian — PRD_1.md §4. FTS (ranking utama) + pg_trgm (fallback fuzzy) + tabel sinonim manual.
// Kolom search_vector & index GIN/trigram dibuat lewat migration SQL manual
// (lihat packages/db/prisma/migrations/*_search_indexes/migration.sql) — Prisma schema
// tidak memodelkan generated tsvector column secara native.

import type { Prisma, PrismaClient } from "@ndooo/db";

type Db = PrismaClient | Prisma.TransactionClient;

export async function resolveSynonyms(db: Db, query: string): Promise<string> {
  const synonyms = await db.searchSynonym.findMany({ where: { isActive: true } });
  if (synonyms.length === 0) return query;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const mapped = words.map((word) => {
    const hit = synonyms.find((s) => s.term.toLowerCase() === word);
    return hit ? hit.mapsTo : word;
  });
  return mapped.join(" ");
}

export type SearchProductRow = {
  id: number;
  name: string;
  slug: string;
  rank: number;
};

/** FTS dulu; kalau nol hasil, fallback ke trigram similarity di nama produk. */
export async function searchProducts(
  db: PrismaClient,
  rawQuery: string,
  limit = 24
): Promise<{ results: SearchProductRow[]; usedFallback: boolean }> {
  const query = await resolveSynonyms(db, rawQuery);

  const ftsResults = await db.$queryRaw<SearchProductRow[]>`
    SELECT id, name, slug, ts_rank(search_vector, websearch_to_tsquery('indonesian', ${query})) AS rank
    FROM products
    WHERE status = 'active' AND search_vector @@ websearch_to_tsquery('indonesian', ${query})
    ORDER BY rank DESC
    LIMIT ${limit}
  `;

  if (ftsResults.length > 0) {
    await db.searchQueryLog.create({ data: { query: rawQuery, resultCount: ftsResults.length } });
    return { results: ftsResults, usedFallback: false };
  }

  const trgmResults = await db.$queryRaw<SearchProductRow[]>`
    SELECT id, name, slug, similarity(name, ${query}) AS rank
    FROM products
    WHERE status = 'active' AND similarity(name, ${query}) > 0.15
    ORDER BY rank DESC
    LIMIT ${limit}
  `;

  await db.searchQueryLog.create({ data: { query: rawQuery, resultCount: trgmResults.length } });
  return { results: trgmResults, usedFallback: true };
}
