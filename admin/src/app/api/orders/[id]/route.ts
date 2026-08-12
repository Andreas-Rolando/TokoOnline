import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { canTransitionOrderStatus, recordMovement, releaseReservationsByOrder, type OrderStatus } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (_req, ctx) => {
  await requireModule("orders");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const order = await prisma.order.findUnique({
    where: { id: Number(id) },
    include: {
      customer: true,
      items: { include: { variant: { select: { sku: true } } } },
      statusLogs: { include: { actor: { select: { email: true } } }, orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
      shipments: { orderBy: { createdAt: "desc" } },
      refundRequests: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) return jsonError(404, "NOT_FOUND");
  return NextResponse.json({ order });
});

const shipmentSchema = z.object({
  courierCode: z.string().min(1),
  serviceCode: z.string().min(1),
  serviceName: z.string().min(1),
  trackingNumber: z.string().min(1),
  costIdr: z.number().int().nonnegative(),
  actualWeightGrams: z.number().int().positive(),
  volumetricWeightGrams: z.number().int().positive(),
  chargeableWeightGrams: z.number().int().positive(),
});

const patchSchema = z.object({
  status: z.string().optional(),
  note: z.string().optional(),
  internalNote: z.string().optional(),
  shipment: shipmentSchema.optional(),
});

export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("orders");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const orderId = Number(id);
  const body = patchSchema.parse(await req.json());

  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } });
  if (!order) return jsonError(404, "NOT_FOUND");

  if (body.status && body.status !== order.status) {
    const from = order.status as OrderStatus;
    const to = body.status as OrderStatus;
    if (!canTransitionOrderStatus(from, to)) {
      return jsonError(400, `INVALID_TRANSITION: ${from} -> ${to}`);
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: orderId }, data: { status: to } });
      await tx.orderStatusLog.create({
        data: { orderId, fromStatus: from, toStatus: to, actorUserId: Number(session.sub), note: body.note },
      });

      if (to === "cancelled") {
        await releaseReservationsByOrder(tx, orderId);
        // Kalau stok sudah dipotong (order sudah `paid`), kembalikan.
        if (from !== "pending_payment") {
          for (const item of order.items) {
            if (!item.variantId || !item.locationId) continue;
            await recordMovement(tx, {
              variantId: item.variantId,
              locationId: item.locationId,
              delta: item.qty,
              reason: "adjustment",
              referenceType: "order",
              referenceId: orderId,
              note: "Pembatalan order — stok dikembalikan",
              actorUserId: Number(session.sub),
            });
          }
        }
      }
    });
  }

  if (body.internalNote !== undefined) {
    await prisma.order.update({ where: { id: orderId }, data: { internalNote: body.internalNote } });
  }

  if (body.shipment) {
    const existing = await prisma.shipment.findFirst({ where: { orderId } });
    if (existing) {
      await prisma.shipment.update({
        where: { id: existing.id },
        data: { ...body.shipment, status: "shipped", shippedAt: existing.shippedAt ?? new Date() },
      });
    } else {
      await prisma.shipment.create({
        data: { orderId, ...body.shipment, status: "shipped", shippedAt: new Date() },
      });
    }
  }

  const updated = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, statusLogs: true, shipments: true, payments: true },
  });

  await logAdminAction({
    session,
    action: "order.updated",
    entityType: "Order",
    entityId: orderId,
    beforeJson: { status: order.status },
    afterJson: { status: updated.status },
  });
  return NextResponse.json({ order: updated });
});
