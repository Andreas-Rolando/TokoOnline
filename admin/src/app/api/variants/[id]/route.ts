import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { canEditPrice } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

const patchSchema = z.object({
  priceIdr: z.number().int().positive().optional(),
  compareAtPriceIdr: z.number().int().positive().nullable().optional(),
  costIdr: z.number().int().positive().nullable().optional(),
  weightGrams: z.number().int().positive().optional(),
  lengthCm: z.number().int().positive().optional(),
  widthCm: z.number().int().positive().optional(),
  heightCm: z.number().int().positive().optional(),
  barcode: z.string().nullable().optional(),
  isPreorder: z.boolean().optional(),
  preorderEtaDate: z.string().datetime().nullable().optional(),
  preorderQuota: z.number().int().positive().nullable().optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// Staff tidak bisa ubah harga (PRD §7.2).
export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("products");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = patchSchema.parse(await req.json());

  if (
    (body.priceIdr !== undefined || body.compareAtPriceIdr !== undefined || body.costIdr !== undefined) &&
    !canEditPrice(session.role)
  ) {
    return jsonError(403, "PRICE_EDIT_FORBIDDEN_FOR_ROLE");
  }

  const before = await prisma.variant.findUniqueOrThrow({ where: { id: Number(id) } });
  const variant = await prisma.variant.update({
    where: { id: Number(id) },
    data: {
      ...body,
      preorderEtaDate: body.preorderEtaDate !== undefined
        ? (body.preorderEtaDate ? new Date(body.preorderEtaDate) : null)
        : undefined,
    },
  });

  await logAdminAction({
    session,
    action: "variant.updated",
    entityType: "Variant",
    entityId: id,
    beforeJson: before,
    afterJson: variant,
  });
  return NextResponse.json({ variant });
});

// §15.5 — kalau pernah dipesan, jangan hapus permanen. Nonaktifkan saja.
export const DELETE = withErrorHandling(async (_req, ctx) => {
  const session = await requireModule("products");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const variantId = Number(id);

  const hasOrderHistory = await prisma.orderItem.findFirst({
    where: { variantId },
    select: { id: true },
  });

  if (hasOrderHistory) {
    const variant = await prisma.variant.update({ where: { id: variantId }, data: { isActive: false } });
    await logAdminAction({
      session,
      action: "variant.deactivated",
      entityType: "Variant",
      entityId: id,
      afterJson: variant,
    });
    return NextResponse.json({ variant, archived: true });
  }

  const before = await prisma.variant.findUniqueOrThrow({ where: { id: variantId } });
  await prisma.variant.delete({ where: { id: variantId } });
  await logAdminAction({
    session,
    action: "variant.deleted",
    entityType: "Variant",
    entityId: id,
    beforeJson: before,
  });
  return NextResponse.json({ ok: true, archived: false });
});
