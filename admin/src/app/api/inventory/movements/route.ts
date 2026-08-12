import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { recordMovement } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (req) => {
  await requireModule("inventory");
  const url = new URL(req.url);
  const variantId = url.searchParams.get("variantId");
  const sku = url.searchParams.get("sku");

  const movements = await prisma.inventoryMovement.findMany({
    where: {
      ...(variantId ? { variantId: Number(variantId) } : {}),
      ...(sku ? { variant: { sku } } : {}),
    },
    include: { variant: { select: { sku: true, product: { select: { name: true } } } }, actor: { select: { email: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return NextResponse.json({ movements });
});

// Ledger, bukan edit langsung (PROGRESS.md) — alasan + qty non-nol wajib (PRD §7.1 "penyesuaian manual dengan alasan wajib").
const adjustSchema = z.object({
  variantId: z.number().int(),
  locationId: z.number().int().optional(),
  delta: z.number().int().refine((n) => n !== 0, "Qty tidak boleh nol"),
  reason: z.enum(["restock", "sale", "return", "adjustment", "damage", "correction", "transfer"]),
  note: z.string().min(1, "Alasan wajib diisi"),
});

export const POST = withErrorHandling(async (req) => {
  const session = await requireModule("inventory");
  const body = adjustSchema.parse(await req.json());

  const location = body.locationId
    ? await prisma.location.findUniqueOrThrow({ where: { id: body.locationId } })
    : await prisma.location.findFirstOrThrow({ where: { isDefault: true } });

  const variant = await prisma.variant.findUnique({ where: { id: body.variantId } });
  if (!variant) return jsonError(404, "VARIANT_NOT_FOUND");

  const movement = await recordMovement(prisma, {
    variantId: body.variantId,
    locationId: location.id,
    delta: body.delta,
    reason: body.reason,
    note: body.note,
    actorUserId: Number(session.sub),
  });

  await logAdminAction({
    session,
    action: "inventory.adjusted",
    entityType: "Variant",
    entityId: body.variantId,
    afterJson: movement,
  });
  return NextResponse.json({ movement }, { status: 201 });
});
