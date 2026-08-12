import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { searchProducts, resolveSynonyms } from "@ndooo/core";
import { withErrorHandling, jsonError } from "@/server/http";

// searchProducts() (packages/core/src/search.ts) only returns {id,name,slug,rank} — enough
// to rank, not enough to render a ProductCard. Enrich here (not in @ndooo/core, which stays
// storefront/admin-agnostic) with the same product shape src/lib/catalog.ts's listProducts()
// returns, so the client can reuse toCatalogProduct() unchanged.
export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  if (!q) return jsonError(400, "q wajib diisi");

  const [{ results, usedFallback }, resolvedQuery] = await Promise.all([
    searchProducts(prisma, q),
    resolveSynonyms(prisma, q),
  ]);

  const ids = results.map((r) => r.id);
  const products = ids.length
    ? await prisma.product.findMany({
        where: { id: { in: ids }, status: "active" },
        include: {
          category: true,
          variants: { where: { isActive: true }, orderBy: { id: "asc" } },
          images: { orderBy: { position: "asc" }, take: 1 },
        },
      })
    : [];
  const byId = new Map(products.map((p) => [p.id, p]));
  // Preserve rank order from searchProducts() — Prisma's findMany doesn't guarantee input order.
  const ordered = ids.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p);

  const mapped = ordered.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    descriptionHtml: p.descriptionHtml,
    createdAt: p.createdAt.toISOString(),
    category: p.category
      ? { id: p.category.id, name: p.category.name, slug: p.category.slug, parentId: p.category.parentId }
      : null,
    variants: p.variants.map((v) => ({
      id: v.id,
      productId: v.productId,
      sku: v.sku,
      priceIdr: v.priceIdr,
      compareAtPriceIdr: v.compareAtPriceIdr,
      weightGrams: v.weightGrams,
      lengthCm: v.lengthCm,
      widthCm: v.widthCm,
      heightCm: v.heightCm,
      isPreorder: v.isPreorder,
      preorderEtaDate: v.preorderEtaDate ? v.preorderEtaDate.toISOString() : null,
      preorderQuota: v.preorderQuota,
      isDefault: v.isDefault,
      isActive: v.isActive,
      stockOnHand: v.stockOnHand,
    })),
    images: p.images.map((img) => ({
      id: img.id,
      productId: img.productId,
      variantId: img.variantId,
      storageKey: img.storageKey,
      alt: img.alt,
      position: img.position,
    })),
  }));

  // PRD §4 — surface the synonym match ("hodie" -> "hoodie") so the UI can say what it searched for.
  const synonymTarget = resolvedQuery.toLowerCase() !== q.toLowerCase() ? resolvedQuery : null;

  return NextResponse.json({ results: mapped, usedFallback, synonymTarget });
});
