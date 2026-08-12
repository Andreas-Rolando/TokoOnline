import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("promo");
  const promotions = await prisma.promotion.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { redemptions: true } } },
  });
  return NextResponse.json({ promotions });
});

const createSchema = z
  .object({
    name: z.string().min(1),
    code: z.string().min(1).nullable().optional(),
    type: z.enum(["percentage", "fixed_amount", "free_shipping"]),
    value: z.number().int().nonnegative(),
    appliesTo: z.enum(["all", "category", "product", "collection"]).default("all"),
    appliesToIdsJson: z.array(z.number().int()).optional(),
    minSubtotalIdr: z.number().int().nonnegative().nullable().optional(),
    maxDiscountIdr: z.number().int().positive().nullable().optional(),
    maxShippingSubsidyIdr: z.number().int().positive().nullable().optional(),
    excludesPreorder: z.boolean().default(true),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    usageLimitTotal: z.number().int().positive().nullable().optional(),
    usageLimitPerCustomer: z.number().int().positive().nullable().optional(),
    isStackable: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  // Wajib: max_discount_idr untuk percentage, max_shipping_subsidy_idr untuk free_shipping (PRD §3.5/§9.2)
  .refine((v) => v.type !== "percentage" || v.maxDiscountIdr, {
    message: "maxDiscountIdr wajib untuk promo percentage",
    path: ["maxDiscountIdr"],
  })
  .refine((v) => v.type !== "free_shipping" || v.maxShippingSubsidyIdr, {
    message: "maxShippingSubsidyIdr wajib untuk promo free_shipping",
    path: ["maxShippingSubsidyIdr"],
  });

export const POST = withErrorHandling(async (req) => {
  const session = await requireModule("promo");
  const body = createSchema.parse(await req.json());

  if (body.code) {
    const existing = await prisma.promotion.findUnique({ where: { code: body.code } });
    if (existing) return jsonError(409, "PROMO_CODE_ALREADY_EXISTS");
  }

  const promotion = await prisma.promotion.create({
    data: {
      ...body,
      startsAt: body.startsAt ? new Date(body.startsAt) : null,
      endsAt: body.endsAt ? new Date(body.endsAt) : null,
    },
  });

  await logAdminAction({
    session,
    action: "promotion.created",
    entityType: "Promotion",
    entityId: promotion.id,
    afterJson: promotion,
  });
  return NextResponse.json({ promotion }, { status: 201 });
});
