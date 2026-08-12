// PRD_1.md §7.1 — Dashboard: omzet hari/minggu/bulan, order per status, stok menipis, PO jatuh tempo, order terbaru.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { requireModule } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const REVENUE_STATUSES = ["paid", "processing", "waiting_stock", "shipped", "delivered", "completed"] as const;
const LOW_STOCK_THRESHOLD = 5;

function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}
function startOfWeek(d: Date) {
  const day = d.getUTCDay();
  const diff = (day + 6) % 7; // Senin = awal minggu
  return startOfDay(new Date(d.getTime() - diff * 86400000));
}
function startOfMonth(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

const DAILY_REVENUE_WINDOW_DAYS = 30;
const TOP_PRODUCTS_LIMIT = 8;

export const GET = withErrorHandling(async () => {
  await requireModule("dashboard");
  const now = new Date();
  const dailyRangeStart = startOfDay(new Date(now.getTime() - (DAILY_REVENUE_WINDOW_DAYS - 1) * 86400000));

  const [
    revenueToday,
    revenueWeek,
    revenueMonth,
    ordersByStatus,
    lowStockVariants,
    overduePreorders,
    recentOrders,
    dailyRevenueOrders,
    revenueOrderItems,
  ] = await Promise.all([
    prisma.order.aggregate({
      _sum: { grandTotalIdr: true },
      where: { status: { in: [...REVENUE_STATUSES] }, placedAt: { gte: startOfDay(now) } },
    }),
    prisma.order.aggregate({
      _sum: { grandTotalIdr: true },
      where: { status: { in: [...REVENUE_STATUSES] }, placedAt: { gte: startOfWeek(now) } },
    }),
    prisma.order.aggregate({
      _sum: { grandTotalIdr: true },
      where: { status: { in: [...REVENUE_STATUSES] }, placedAt: { gte: startOfMonth(now) } },
    }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.variant.findMany({
      where: { isActive: true, isPreorder: false, stockOnHand: { lte: LOW_STOCK_THRESHOLD } },
      select: { id: true, sku: true, stockOnHand: true, product: { select: { name: true } } },
      take: 20,
      orderBy: { stockOnHand: "asc" },
    }),
    prisma.variant.findMany({
      where: { isPreorder: true, isActive: true, preorderEtaDate: { lt: now } },
      select: { id: true, sku: true, preorderEtaDate: true, product: { select: { name: true } } },
      take: 20,
      orderBy: { preorderEtaDate: "asc" },
    }),
    prisma.order.findMany({
      orderBy: { placedAt: "desc" },
      take: 10,
      select: { id: true, orderNumber: true, email: true, status: true, grandTotalIdr: true, placedAt: true },
    }),
    // Bucketed in JS below rather than a raw SQL date_trunc — store scale is well under
    // PRD §0's 5.000 SKU ceiling, so 30 days of orders in memory is cheap and this avoids
    // casting OrderStatus into raw SQL (Prisma's typed `in` filter already handles the enum).
    prisma.order.findMany({
      where: { status: { in: [...REVENUE_STATUSES] }, placedAt: { gte: dailyRangeStart } },
      select: { placedAt: true, grandTotalIdr: true },
    }),
    prisma.orderItem.findMany({
      where: { order: { status: { in: [...REVENUE_STATUSES] } } },
      select: { productName: true, qty: true },
    }),
  ]);

  const revenueByDay = new Map<string, number>();
  for (const o of dailyRevenueOrders) {
    const key = o.placedAt.toISOString().slice(0, 10);
    revenueByDay.set(key, (revenueByDay.get(key) ?? 0) + o.grandTotalIdr);
  }
  const dailyRevenue = Array.from({ length: DAILY_REVENUE_WINDOW_DAYS }, (_, i) => {
    const key = new Date(dailyRangeStart.getTime() + i * 86400000).toISOString().slice(0, 10);
    return { date: key, revenueIdr: revenueByDay.get(key) ?? 0 };
  });

  const qtyByProduct = new Map<string, number>();
  for (const item of revenueOrderItems) {
    qtyByProduct.set(item.productName, (qtyByProduct.get(item.productName) ?? 0) + item.qty);
  }
  const topProducts = Array.from(qtyByProduct, ([productName, qtySold]) => ({ productName, qtySold }))
    .sort((a, b) => b.qtySold - a.qtySold)
    .slice(0, TOP_PRODUCTS_LIMIT);

  return NextResponse.json({
    revenue: {
      today: revenueToday._sum.grandTotalIdr ?? 0,
      week: revenueWeek._sum.grandTotalIdr ?? 0,
      month: revenueMonth._sum.grandTotalIdr ?? 0,
    },
    ordersByStatus: ordersByStatus.map((s) => ({ status: s.status, count: s._count._all })),
    lowStockVariants,
    overduePreorders,
    recentOrders,
    dailyRevenue,
    topProducts,
  });
});
