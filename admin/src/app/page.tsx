"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { fmtIDR } from "@/lib/format";
import { orderTagInfo } from "@/lib/data";
import type { OrderStatus } from "@/lib/types";
import { RevenueTrendChart, type RevenueTrendPoint } from "@/components/charts/revenue-trend-chart";
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";

// PRD_1.md §7.1 — Dashboard: omzet hari/minggu/bulan, order per status, stok menipis,
// PO jatuh tempo, order terbaru. Data dari GET /api/reports/dashboard.
type DashboardData = {
  revenue: { today: number; week: number; month: number };
  ordersByStatus: { status: OrderStatus; count: number }[];
  lowStockVariants: { id: number; sku: string; stockOnHand: number; product: { name: string } }[];
  overduePreorders: { id: number; sku: string; preorderEtaDate: string; product: { name: string } }[];
  recentOrders: {
    id: number;
    orderNumber: string;
    email: string;
    status: OrderStatus;
    grandTotalIdr: number;
    placedAt: string;
  }[];
  dailyRevenue: RevenueTrendPoint[];
  topProducts: { productName: string; qtySold: number }[];
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reports/dashboard")
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Gagal memuat dashboard");
        }
        return res.json() as Promise<DashboardData>;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Gagal memuat dashboard");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div>
        <PageHeader moduleId="dashboard" />
        <div className="card text-sm text-accent-700">Gagal memuat dashboard: {error}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div>
        <PageHeader moduleId="dashboard" />
        <div className="card text-sm text-muted">Memuat…</div>
      </div>
    );
  }

  const totalOrders = data.ordersByStatus.reduce((sum, s) => sum + s.count, 0);

  const kpis = [
    { label: "Omzet Hari Ini", value: fmtIDR(data.revenue.today), accent: true },
    { label: "Omzet Minggu Ini", value: fmtIDR(data.revenue.week), accent: false },
    { label: "Omzet Bulan Ini", value: fmtIDR(data.revenue.month), accent: false },
    { label: "Total Order", value: String(totalOrders), accent: false },
  ];

  return (
    <div>
      <PageHeader moduleId="dashboard" />

      <div className="grid grid-cols-4 gap-4 mb-8">
        {kpis.map((k) => (
          <div key={k.label} className="card">
            <div className="card-kicker">{k.label}</div>
            <div className="font-heading text-[28px] tabular-nums mt-1.5">{k.value}</div>
            {k.accent && <div className="text-xs mt-1.5 text-accent-700">hari ini</div>}
          </div>
        ))}
      </div>

      <div className="card mb-6">
        <div className="card-title mb-3.5">Tren Omzet 30 Hari Terakhir</div>
        <RevenueTrendChart data={data.dailyRevenue} />
      </div>

      <div className="grid gap-6" style={{ gridTemplateColumns: "1.4fr 1fr" }}>
        <div className="flex flex-col gap-6">
          <div className="card">
            <div className="card-title mb-3.5">Order Terbaru</div>
          {data.recentOrders.length === 0 ? (
            <div className="text-sm text-muted">Belum ada order.</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>No. Order</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {data.recentOrders.map((o) => {
                  const [statusLabel, tagClass] = orderTagInfo(o.status);
                  return (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/order/${o.id}`}>{o.orderNumber}</Link>
                      </td>
                      <td>{o.email}</td>
                      <td>
                        <span className={`tag ${tagClass}`}>{statusLabel}</span>
                      </td>
                      <td className="text-right tabular-nums">{fmtIDR(o.grandTotalIdr)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          </div>

          <div className="card">
            <div className="card-title mb-2.5">Produk Terlaris</div>
            <HorizontalBarChart
              data={data.topProducts.map((p) => ({ key: p.productName, label: p.productName, value: p.qtySold }))}
              formatValue={(n) => `${n} terjual`}
              emptyLabel="Belum ada penjualan."
            />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="card">
            <div className="card-title mb-2.5">Order per Status</div>
            <HorizontalBarChart
              data={data.ordersByStatus.map((s) => ({
                key: s.status,
                label: orderTagInfo(s.status)[0],
                value: s.count,
              }))}
              emptyLabel="Belum ada order."
            />
          </div>

          <div className="card">
            <div className="card-title mb-2.5">Stok Menipis</div>
            {data.lowStockVariants.length === 0 ? (
              <div className="text-sm text-muted">Tidak ada stok menipis.</div>
            ) : (
              data.lowStockVariants.slice(0, 6).map((v) => (
                <div
                  key={v.id}
                  className="flex justify-between py-1.5 border-b border-divider text-sm last:border-b-0"
                >
                  <span>
                    {v.product.name} — {v.sku}
                  </span>
                  <span className="tag tag-accent">{v.stockOnHand} unit</span>
                </div>
              ))
            )}
          </div>

          <div className="card">
            <div className="card-title mb-2.5">Pre-Order Jatuh Tempo</div>
            {data.overduePreorders.length === 0 ? (
              <div className="text-sm text-muted">Tidak ada PO jatuh tempo.</div>
            ) : (
              data.overduePreorders.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className="flex justify-between py-1.5 border-b border-divider text-sm last:border-b-0"
                >
                  <span>
                    {p.product.name} — {p.sku}
                  </span>
                  <span className="text-muted">
                    ETA {new Date(p.preorderEtaDate).toLocaleDateString("id-ID")}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
