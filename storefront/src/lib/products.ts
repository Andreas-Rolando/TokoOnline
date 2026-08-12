// Pure helpers over the normalized CatalogProduct view-model — safe to import from client
// components (no Prisma/DB access here; see src/lib/catalog.ts for the server-only data
// access that produces ApiProductListItem/ApiProductDetail for these helpers to consume).
import type { ApiProductListItem, BadgeLabel, CatalogProduct } from "./types";

export type CollectionKey = "all" | "new" | "sale" | "preorder";

export const COLLECTION_TITLES: Record<CollectionKey, string> = {
  all: "Semua Produk",
  new: "New Arrival",
  sale: "Sale",
  preorder: "Pre-Order",
};

// No explicit "is_new" flag exists in the schema (PRD §3.1) — approximate it from recency,
// same idea as a merchandiser eyeballing "recently added" in the admin product list.
const NEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function toCatalogProduct(p: ApiProductListItem): CatalogProduct {
  const active = p.variants.filter((v) => v.isActive);
  const priced = active.length > 0 ? active : p.variants;
  const cheapest = priced.reduce<ApiProductListItem["variants"][number] | null>(
    (min, v) => (min === null || v.priceIdr < min.priceIdr ? v : min),
    null
  );
  const stocks = priced.map((v) => v.stockOnHand);

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    categoryName: p.category?.name ?? "",
    imageKey: p.images[0]?.storageKey ?? null,
    priceIdr: cheapest?.priceIdr ?? 0,
    compareAtPriceIdr: cheapest?.compareAtPriceIdr ?? null,
    isPreorder: priced.some((v) => v.isPreorder),
    isNew: Date.now() - new Date(p.createdAt).getTime() < NEW_WINDOW_MS,
    totalStock: stocks.reduce((sum, s) => sum + s, 0),
    minStock: stocks.length > 0 ? Math.min(...stocks) : 0,
  };
}

export function isInStock(p: CatalogProduct): boolean {
  return p.isPreorder || p.totalStock > 0;
}

export function getBadgeLabel(p: CatalogProduct): BadgeLabel | null {
  if (p.isPreorder) return "Pre-Order";
  if (p.compareAtPriceIdr) return "Sale";
  if (p.isNew) return "New";
  return null;
}

export function getLowStockNote(p: CatalogProduct): string | null {
  if (p.isPreorder) return null;
  if (p.totalStock === 0) return "Segera hadir";
  if (p.totalStock <= 5) return "Stok terbatas";
  return null;
}
