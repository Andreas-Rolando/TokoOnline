// Order tracking — PRD_1.md §5.1 "akses lewat nomor order + email, tanpa login".
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url);
  const orderNumber = url.searchParams.get("orderNumber")?.trim();
  const email = url.searchParams.get("email")?.trim().toLowerCase();
  if (!orderNumber || !email) return jsonError(400, "orderNumber & email wajib diisi");

  const order = await prisma.order.findFirst({
    where: { orderNumber, email: { equals: email, mode: "insensitive" } },
    include: {
      items: true,
      statusLogs: { orderBy: { createdAt: "asc" } },
      shipments: true,
      payments: { select: { method: true, status: true, paidAt: true } },
    },
  });
  if (!order) return jsonError(404, "ORDER_NOT_FOUND");

  return NextResponse.json({ order });
});
