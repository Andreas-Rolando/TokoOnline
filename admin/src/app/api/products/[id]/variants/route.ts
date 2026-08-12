import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const createSchema = z.object({
  sku: z.string().min(1),
  priceIdr: z.number().int().positive(),
  compareAtPriceIdr: z.number().int().positive().nullable().optional(),
  costIdr: z.number().int().positive().nullable().optional(),
  weightGrams: z.number().int().positive(),
  lengthCm: z.number().int().positive(),
  widthCm: z.number().int().positive(),
  heightCm: z.number().int().positive(),
  barcode: z.string().nullable().optional(),
  isPreorder: z.boolean().default(false),
  preorderEtaDate: z.string().datetime().nullable().optional(),
  preorderQuota: z.number().int().positive().nullable().optional(),
  isDefault: z.boolean().default(false),
  optionValueIds: z.array(z.number().int()).default([]),
});

export const POST = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("products");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = createSchema.parse(await req.json());
  const productId = Number(id);

  const variant = await prisma.$transaction(async (tx) => {
    const created = await tx.variant.create({
      data: {
        productId,
        sku: body.sku,
        priceIdr: body.priceIdr,
        compareAtPriceIdr: body.compareAtPriceIdr ?? null,
        costIdr: body.costIdr ?? null,
        weightGrams: body.weightGrams,
        lengthCm: body.lengthCm,
        widthCm: body.widthCm,
        heightCm: body.heightCm,
        barcode: body.barcode ?? null,
        isPreorder: body.isPreorder,
        preorderEtaDate: body.preorderEtaDate ? new Date(body.preorderEtaDate) : null,
        preorderQuota: body.preorderQuota ?? null,
        isDefault: body.isDefault,
      },
    });
    if (body.optionValueIds.length > 0) {
      await tx.variantOptionValue.createMany({
        data: body.optionValueIds.map((optionValueId) => ({ variantId: created.id, optionValueId })),
      });
    }
    return created;
  });

  await logAdminAction({
    session,
    action: "variant.created",
    entityType: "Variant",
    entityId: variant.id,
    afterJson: variant,
  });
  return NextResponse.json({ variant }, { status: 201 });
});
