// PRD_1.md §8.4 — ekspor CSV rekap PPN per masa pajak. Bukan integrasi e-Faktur/Coretax,
// cukup diserahkan ke akuntan.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { calcLineTax, type TaxSettings } from "@ndooo/core";
import { requireModule } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (req) => {
  await requireModule("reports");
  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (!from || !to) return jsonError(400, "from & to (ISO date) wajib diisi");

  const orders = await prisma.order.findMany({
    where: { placedAt: { gte: new Date(from), lte: new Date(to) }, taxIdr: { gt: 0 } },
    include: { items: true, customer: { select: { npwp: true } } },
    orderBy: { placedAt: "asc" },
  });

  const rows = [["tanggal", "nomor_order", "npwp", "dpp_idr", "ppn_idr", "total_idr"]];
  for (const order of orders) {
    const settings = order.taxConfigJson as unknown as TaxSettings;
    let dppTotal = 0;
    for (const item of order.items) {
      const result = calcLineTax(
        { taxableAmountIdr: item.lineTotalIdr, taxClass: item.taxClass },
        settings
      );
      dppTotal += result.dppIdr;
    }
    rows.push([
      order.placedAt.toISOString().slice(0, 10),
      order.orderNumber,
      order.customer?.npwp ?? "",
      String(dppTotal),
      String(order.taxIdr),
      String(order.grandTotalIdr),
    ]);
  }

  const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rekap-ppn-${from}_${to}.csv"`,
    },
  });
});
