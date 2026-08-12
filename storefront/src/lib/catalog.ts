// Server-only data access for storefront pages (React Server Components). Mirrors the
// Prisma queries in src/app/api/products/**/route.ts field-for-field, so page output and
// API responses never drift — queried directly here instead of self-fetching those routes
// over HTTP, since Next.js Server Components have no reliable relative-fetch story for
// same-app route handlers and this avoids an extra JSON round trip for read-only catalog
// data. Client components (search, cart, checkout, tracking) still hit the real API routes.
//
// Every page that calls into this module must opt out of static generation
// (`export const dynamic = "force-dynamic"`) — there is no live database at build time
// (see PROGRESS.md), so these queries must never run during `next build`.
import { prisma } from "@ndooo/db";
import { getAvailableStock } from "@ndooo/core";
import type { ApiProductDetail, ApiProductListItem } from "./types";
import type { CollectionKey } from "./products";

export async function listProducts(
  params: {
    categorySlug?: string;
    collectionSlug?: string;
    tag?: "new" | "sale" | "preorder";
  } = {}
): Promise<ApiProductListItem[]> {
  const { categorySlug, collectionSlug, tag } = params;

  const products = await prisma.product.findMany({
    where: {
      status: "active",
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(collectionSlug ? { collectionLinks: { some: { collection: { slug: collectionSlug } } } } : {}),
      ...(tag === "preorder" ? { variants: { some: { isPreorder: true } } } : {}),
      ...(tag === "sale" ? { variants: { some: { compareAtPriceIdr: { not: null } } } } : {}),
    },
    include: {
      category: true,
      variants: { where: { isActive: true }, orderBy: { id: "asc" } },
      images: { orderBy: { position: "asc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return products.map((p) => ({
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
}

// Collection slugs seeded per PRD §2 ("New Arrival", "Sale", "Pre-Order") match the
// /collection/[new|sale|preorder|all] routes 1:1 — "all" means no collection filter.
export async function getCollectionProducts(key: CollectionKey): Promise<ApiProductListItem[]> {
  if (key === "all") return listProducts();
  return listProducts({ collectionSlug: key });
}

export async function listCategories(): Promise<{ slug: string; name: string }[]> {
  const categories = await prisma.category.findMany({
    where: { isActive: true, products: { some: { status: "active" } } },
    orderBy: { position: "asc" },
  });
  return categories.map((c) => ({ slug: c.slug, name: c.name }));
}

export async function getProductBySlug(slug: string): Promise<ApiProductDetail | null> {
  const product = await prisma.product.findFirst({
    where: { slug, status: "active" },
    include: {
      category: true,
      options: { include: { values: true }, orderBy: { position: "asc" } },
      variants: {
        where: { isActive: true },
        include: { optionValues: { include: { optionValue: true } }, images: true },
        orderBy: { id: "asc" },
      },
      images: { orderBy: { position: "asc" } },
      reviews: { where: { status: "approved" }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!product) return null;

  const location = await prisma.location.findFirst({ where: { isDefault: true } });
  const variants = await Promise.all(
    product.variants.map(async (v) => ({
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
      optionValues: v.optionValues.map((ov) => ({
        optionValue: {
          id: ov.optionValue.id,
          optionId: ov.optionValue.optionId,
          value: ov.optionValue.value,
          position: ov.optionValue.position,
        },
      })),
      images: v.images.map((img) => ({
        id: img.id,
        productId: img.productId,
        variantId: img.variantId,
        storageKey: img.storageKey,
        alt: img.alt,
        position: img.position,
      })),
      availableStock: location ? await getAvailableStock(prisma, v.id, location.id) : v.stockOnHand,
    }))
  );

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
      : null;

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    descriptionHtml: product.descriptionHtml,
    createdAt: product.createdAt.toISOString(),
    category: product.category
      ? {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
          parentId: product.category.parentId,
        }
      : null,
    options: product.options.map((o) => ({
      id: o.id,
      productId: o.productId,
      name: o.name,
      position: o.position,
      values: o.values.map((v) => ({ id: v.id, optionId: v.optionId, value: v.value, position: v.position })),
    })),
    variants,
    images: product.images.map((img) => ({
      id: img.id,
      productId: img.productId,
      variantId: img.variantId,
      storageKey: img.storageKey,
      alt: img.alt,
      position: img.position,
    })),
    reviews: product.reviews.map((r) => ({
      id: r.id,
      productId: r.productId,
      rating: r.rating,
      body: r.body,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
    })),
    avgRating,
    reviewCount: product.reviews.length,
  };
}
