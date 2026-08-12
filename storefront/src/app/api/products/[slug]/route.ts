import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { getAvailableStock } from "@ndooo/core";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (_req, ctx) => {
  const { slug } = await (ctx as { params: Promise<{ slug: string }> }).params;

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
  if (!product) return jsonError(404, "NOT_FOUND");

  const location = await prisma.location.findFirst({ where: { isDefault: true } });
  const variantsWithStock = await Promise.all(
    product.variants.map(async (v) => ({
      ...v,
      availableStock: location ? await getAvailableStock(prisma, v.id, location.id) : v.stockOnHand,
    }))
  );

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length
      : null;

  return NextResponse.json({
    product: { ...product, variants: variantsWithStock, avgRating, reviewCount: product.reviews.length },
  });
});
