import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  value: z.number().int().nonnegative().optional(),
  minSubtotalIdr: z.number().int().nonnegative().nullable().optional(),
  maxDiscountIdr: z.number().int().positive().nullable().optional(),
  maxShippingSubsidyIdr: z.number().int().positive().nullable().optional(),
  excludesPreorder: z.boolean().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  usageLimitTotal: z.number().int().positive().nullable().optional(),
  usageLimitPerCustomer: z.number().int().positive().nullable().optional(),
  isStackable: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("promo");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = patchSchema.parse(await req.json());

  const before = await prisma.promotion.findUniqueOrThrow({ where: { id: Number(id) } });
  const promotion = await prisma.promotion.update({
    where: { id: Number(id) },
    data: {
      ...body,
      startsAt: body.startsAt !== undefined ? (body.startsAt ? new Date(body.startsAt) : null) : undefined,
      endsAt: body.endsAt !== undefined ? (body.endsAt ? new Date(body.endsAt) : null) : undefined,
    },
  });

  await logAdminAction({
    session,
    action: "promotion.updated",
    entityType: "Promotion",
    entityId: id,
    beforeJson: before,
    afterJson: promotion,
  });
  return NextResponse.json({ promotion });
});

export const DELETE = withErrorHandling(async (_req, ctx) => {
  const session = await requireModule("promo");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;

  const before = await prisma.promotion.findUniqueOrThrow({ where: { id: Number(id) } });
  await prisma.promotion.update({ where: { id: Number(id) }, data: { isActive: false } });

  await logAdminAction({
    session,
    action: "promotion.deactivated",
    entityType: "Promotion",
    entityId: id,
    beforeJson: before,
  });
  return NextResponse.json({ ok: true });
});
