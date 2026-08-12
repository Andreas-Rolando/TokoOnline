// Nomor order — PRD_1.md §3.3, format INV/20260811/0001.
// Dihitung dari jumlah order hari itu + 1. Race condition ditangani lewat retry di caller
// (unique constraint di Order.order_number akan menolak tabrakan — lihat createOrder di storefront).

import type { Prisma, PrismaClient } from "@ndooo/db";

type Db = PrismaClient | Prisma.TransactionClient;

function datePrefix(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

export async function nextOrderNumber(db: Db, date: Date = new Date()): Promise<string> {
  const prefix = `INV/${datePrefix(date)}/`;
  const last = await db.order.findFirst({
    where: { orderNumber: { startsWith: prefix } },
    orderBy: { orderNumber: "desc" },
    select: { orderNumber: true },
  });
  const lastSeq = last ? Number(last.orderNumber.slice(prefix.length)) : 0;
  const nextSeq = (Number.isFinite(lastSeq) ? lastSeq : 0) + 1;
  return `${prefix}${String(nextSeq).padStart(4, "0")}`;
}

export const ORDER_NUMBER_MAX_RETRIES = 5;
