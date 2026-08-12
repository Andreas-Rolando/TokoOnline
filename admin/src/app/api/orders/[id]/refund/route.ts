// Refund manual VA/QRIS — PRD_1.md §15.2. Owner dan Manager, bukan Staff.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { canApproveRefund, canTransitionOrderStatus, type OrderStatus } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

const createSchema = z.object({
  bankName: z.string().min(1),
  accountNumber: z.string().min(1),
  accountHolderName: z.string().min(1),
  amountIdr: z.number().int().positive(),
  reason: z.string().optional(),
});

export const POST = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("orders");
  if (!canApproveRefund(session.role)) return jsonError(403, "FORBIDDEN");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = createSchema.parse(await req.json());

  const refund = await prisma.refundRequest.create({
    data: { orderId: Number(id), ...body, status: "requested" },
  });

  await logAdminAction({
    session,
    action: "refund.requested",
    entityType: "RefundRequest",
    entityId: refund.id,
    afterJson: refund,
  });
  return NextResponse.json({ refund }, { status: 201 });
});

const TRANSITIONS: Record<string, string[]> = {
  requested: ["approved", "rejected"],
  approved: ["transferred", "rejected"],
  transferred: ["confirmed"],
  rejected: [],
  confirmed: [],
};

const patchSchema = z.object({
  refundId: z.number().int(),
  status: z.enum(["approved", "rejected", "transferred", "confirmed"]),
  proofOfTransferKey: z.string().optional(),
});

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("orders");
  if (!canApproveRefund(session.role)) return jsonError(403, "FORBIDDEN");
  const body = patchSchema.parse(await req.json());

  const before = await prisma.refundRequest.findUniqueOrThrow({ where: { id: body.refundId } });
  if (!TRANSITIONS[before.status]?.includes(body.status)) {
    return jsonError(400, `INVALID_TRANSITION: ${before.status} -> ${body.status}`);
  }

  // Confirming a refund always means the order becomes `refunded` — check that transition is
  // legal BEFORE writing anything, so a refund can never end up "confirmed" while the order
  // status silently stays put (previously the order-status update was best-effort and skipped
  // quietly on an illegal transition, leaving the two records inconsistent with no error).
  let orderFromStatus: OrderStatus | null = null;
  if (body.status === "confirmed") {
    const order = await prisma.order.findUniqueOrThrow({ where: { id: before.orderId } });
    orderFromStatus = order.status as OrderStatus;
    if (!canTransitionOrderStatus(orderFromStatus, "refunded")) {
      return jsonError(
        400,
        `INVALID_TRANSITION: order status "${orderFromStatus}" tidak bisa dipindah ke "refunded"`
      );
    }
  }

  const refund = await prisma.$transaction(async (tx) => {
    const updated = await tx.refundRequest.update({
      where: { id: body.refundId },
      data: {
        status: body.status,
        proofOfTransferKey: body.proofOfTransferKey,
        approvedByUserId: body.status === "approved" ? Number(session.sub) : before.approvedByUserId,
      },
    });

    if (body.status === "confirmed" && orderFromStatus) {
      await tx.order.update({ where: { id: before.orderId }, data: { status: "refunded" } });
      await tx.orderStatusLog.create({
        data: {
          orderId: before.orderId,
          fromStatus: orderFromStatus,
          toStatus: "refunded",
          actorUserId: Number(session.sub),
          note: "Refund manual dikonfirmasi",
        },
      });
    }

    return updated;
  });

  await logAdminAction({
    session,
    action: `refund.${body.status}`,
    entityType: "RefundRequest",
    entityId: refund.id,
    beforeJson: before,
    afterJson: refund,
  });
  return NextResponse.json({ refund });
});
