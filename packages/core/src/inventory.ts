// Inventory ledger — PRD_1.md Bagian 3.2.
// Stok TIDAK PERNAH di-UPDATE langsung. Available stock = SUM(movements) - SUM(reservasi aktif).
// variant.stock_on_hand adalah cache untuk performa; kalau beda dengan ledger, ledger yang menang.

import type { Prisma, PrismaClient, InventoryReason } from "@ndooo/db";

type Db = PrismaClient | Prisma.TransactionClient;

export type PaymentMethodGroup = "qris_ewallet" | "credit_card" | "virtual_account";

/** TTL reservasi default per metode bayar (§3.2). VA dikonfigurasi per-toko, ini fallback. */
export const DEFAULT_RESERVATION_TTL_MS: Record<PaymentMethodGroup, number> = {
  qris_ewallet: 15 * 60 * 1000,
  credit_card: 5 * 60 * 1000,
  virtual_account: 6 * 60 * 60 * 1000,
};

export function paymentMethodGroup(method: string): PaymentMethodGroup {
  const m = method.toLowerCase();
  if (m.startsWith("va_") || m.includes("virtual_account")) return "virtual_account";
  if (m === "cc" || m.includes("credit_card") || m.includes("card")) return "credit_card";
  return "qris_ewallet";
}

/** Stok tersedia = ledger dikurangi reservasi aktif (belum expired, belum released). */
export async function getAvailableStock(
  db: Db,
  variantId: number,
  locationId: number
): Promise<number> {
  const [movementSum, reservedSum] = await Promise.all([
    db.inventoryMovement.aggregate({
      where: { variantId, locationId },
      _sum: { delta: true },
    }),
    db.stockReservation.aggregate({
      where: {
        variantId,
        locationId,
        releasedAt: null,
        expiresAt: { gt: new Date() },
      },
      _sum: { qty: true },
    }),
  ]);
  return (movementSum._sum.delta ?? 0) - (reservedSum._sum.qty ?? 0);
}

export async function recordMovement(
  db: Db,
  input: {
    variantId: number;
    locationId: number;
    delta: number;
    reason: InventoryReason;
    referenceType?: string;
    referenceId?: number;
    note?: string;
    actorUserId?: number;
  }
) {
  const movement = await db.inventoryMovement.create({ data: input });
  await db.variant.update({
    where: { id: input.variantId },
    data: { stockOnHand: { increment: input.delta } },
  });
  return movement;
}

/**
 * Reservasi stok untuk satu item cart/checkout.
 * Varian pre-order dilewati dari cek ketersediaan — stoknya boleh negatif secara konseptual (§10.1).
 * Lempar error kalau ready-stock tidak cukup, supaya caller bisa tampilkan "stok habis".
 */
export async function reserveStock(
  db: Db,
  input: {
    variantId: number;
    locationId: number;
    qty: number;
    cartId: string;
    ttlMs: number;
    isPreorder: boolean;
    orderId?: number;
  }
) {
  if (!input.isPreorder) {
    const available = await getAvailableStock(db, input.variantId, input.locationId);
    if (available < input.qty) {
      throw new Error(`INSUFFICIENT_STOCK: available=${available}, requested=${input.qty}`);
    }
  }
  return db.stockReservation.create({
    data: {
      variantId: input.variantId,
      locationId: input.locationId,
      qty: input.qty,
      cartId: input.cartId,
      expiresAt: new Date(Date.now() + input.ttlMs),
      orderId: input.orderId,
    },
  });
}

export async function releaseReservation(db: Db, reservationId: number) {
  return db.stockReservation.update({
    where: { id: reservationId },
    data: { releasedAt: new Date() },
  });
}

export async function releaseReservationsByCart(db: Db, cartId: string) {
  return db.stockReservation.updateMany({
    where: { cartId, releasedAt: null },
    data: { releasedAt: new Date() },
  });
}

export async function releaseReservationsByOrder(db: Db, orderId: number) {
  return db.stockReservation.updateMany({
    where: { orderId, releasedAt: null },
    data: { releasedAt: new Date() },
  });
}

/** Job berkala: lepas reservasi yang sudah lewat expires_at. Panggil juga saat webhook expire/cancel masuk. */
export async function releaseExpiredReservations(db: Db) {
  return db.stockReservation.updateMany({
    where: { releasedAt: null, expiresAt: { lt: new Date() } },
    data: { releasedAt: new Date() },
  });
}

/** Konversi reservasi jadi pengurangan stok nyata (dipanggil saat order beralih ke `paid`). */
export async function commitReservationAsSale(
  db: Db,
  input: { variantId: number; locationId: number; qty: number; orderId: number; actorUserId?: number }
) {
  return recordMovement(db, {
    variantId: input.variantId,
    locationId: input.locationId,
    delta: -Math.abs(input.qty),
    reason: "sale",
    referenceType: "order",
    referenceId: input.orderId,
    actorUserId: input.actorUserId,
  });
}
