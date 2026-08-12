import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { getAvailableStock } from "@ndooo/core";
import { requireModule } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const LOW_STOCK_THRESHOLD = 5;

export const GET = withErrorHandling(async (req) => {
  await requireModule("inventory");
  const url = new URL(req.url);
  const q = url.searchParams.get("q");
  const lowStockOnly = url.searchParams.get("lowStock") === "1";

  const location = await prisma.location.findFirstOrThrow({ where: { isDefault: true } });

  const variants = await prisma.variant.findMany({
    where: {
      isActive: true,
      ...(q
        ? {
            OR: [
              { sku: { contains: q, mode: "insensitive" as const } },
              { product: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    },
    include: {
      product: { select: { name: true, slug: true } },
      optionValues: { include: { optionValue: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  const rows = await Promise.all(
    variants.map(async (v) => {
      const available = await getAvailableStock(prisma, v.id, location.id);
      return {
        variantId: v.id,
        sku: v.sku,
        productName: v.product.name,
        label: v.optionValues.map((ov) => ov.optionValue.value).join(" / "),
        stockOnHand: v.stockOnHand,
        available,
        isPreorder: v.isPreorder,
        lowStock: !v.isPreorder && available > 0 && available <= LOW_STOCK_THRESHOLD,
        outOfStock: !v.isPreorder && available <= 0,
      };
    })
  );

  const filtered = lowStockOnly ? rows.filter((r) => r.lowStock || r.outOfStock) : rows;
  return NextResponse.json({ rows: filtered });
});
