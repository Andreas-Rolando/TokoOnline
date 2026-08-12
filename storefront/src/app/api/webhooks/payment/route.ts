// Webhook payment — PRD_1.md §3.4/§13. Wajib idempotent, verifikasi signature, jangan pernah
// percaya status dari redirect browser — hanya webhook server-to-server yang sah.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import {
  commitReservationAsSale,
  releaseReservationsByOrder,
  canTransitionOrderStatus,
  type OrderStatus,
} from "@ndooo/core";
import { getPaymentProvider } from "@/server/providers";
import { withErrorHandling, jsonError } from "@/server/http";

export const POST = withErrorHandling(async (req) => {
  const payload = (await req.json()) as Record<string, unknown>;
  const provider = await getPaymentProvider();

  if (!provider.verifyWebhookSignature(payload)) {
    return jsonError(401, "INVALID_SIGNATURE");
  }

  const notification = provider.parseWebhookNotification(payload);

  const payment = await prisma.payment.findUnique({
    where: { gatewayReference: notification.gatewayReference },
    include: { order: { include: { items: true } } },
  });
  if (!payment) return jsonError(404, "PAYMENT_NOT_FOUND");

  // Idempotent — event yang sama boleh dikirim gateway berkali-kali.
  if (payment.status === notification.status) {
    return NextResponse.json({ ok: true, alreadyProcessed: true });
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: notification.status,
      paidAt: notification.paidAt,
      rawPayloadJson: notification.raw as object,
    },
  });

  const order = payment.order;
  const nextOrderStatus: OrderStatus | null =
    notification.status === "settled"
      ? "paid"
      : notification.status === "expired"
        ? "expired"
        : notification.status === "failed"
          ? "cancelled"
          : null;

  if (nextOrderStatus && canTransitionOrderStatus(order.status as OrderStatus, nextOrderStatus)) {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { status: nextOrderStatus } });
      await tx.orderStatusLog.create({
        data: {
          orderId: order.id,
          fromStatus: order.status as OrderStatus,
          toStatus: nextOrderStatus,
          note: `Webhook ${provider.name}: ${notification.status}`,
        },
      });

      if (nextOrderStatus === "paid") {
        for (const item of order.items) {
          if (!item.variantId || !item.locationId) continue;
          await commitReservationAsSale(tx, {
            variantId: item.variantId,
            locationId: item.locationId,
            qty: item.qty,
            orderId: order.id,
          });
        }
        await releaseReservationsByOrder(tx, order.id);
      }

      // §3.2 — reservasi wajib dilepas begitu webhook expire/cancel masuk, jangan andalkan job saja.
      if (nextOrderStatus === "expired" || nextOrderStatus === "cancelled") {
        await releaseReservationsByOrder(tx, order.id);
      }
    });
  }

  return NextResponse.json({ ok: true });
});
