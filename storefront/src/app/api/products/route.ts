import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url);
  const categorySlug = url.searchParams.get("category");
  const collectionSlug = url.searchParams.get("collection");
  const tag = url.searchParams.get("tag"); // "new" | "sale" | "preorder"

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

  return NextResponse.json({ products });
});
