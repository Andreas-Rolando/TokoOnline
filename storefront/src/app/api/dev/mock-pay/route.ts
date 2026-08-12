// Dev-only: simulasikan webhook "settled" dari MockPaymentProvider tanpa kredensial gateway asli.
// Supaya alur checkout end-to-end bisa dites lokal sebelum Midtrans sandbox disambung.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { withErrorHandling, jsonError } from "@/server/http";

export const POST = withErrorHandling(async (req) => {
  if (process.env.NODE_ENV === "production") return jsonError(403, "DEV_ONLY");

  const { orderNumber } = (await req.json()) as { orderNumber: string };
  const payment = await prisma.payment.findFirst({ where: { gatewayReference: orderNumber } });
  if (!payment) return jsonError(404, "PAYMENT_NOT_FOUND");

  const origin = new URL(req.url).origin;
  const res = await fetch(`${origin}/api/webhooks/payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      orderNumber,
      status: "settled",
      method: payment.method,
      grossAmountIdr: payment.amountIdr,
    }),
  });
  return NextResponse.json(await res.json());
});
