"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { fmtIDR } from "@/lib/format";
import { cn } from "@/components/ui";
import { listOrders, orderStatusInfo, type OrderListItem } from "@/lib/api/orders";
import { ApiRequestError } from "@/lib/api/client";

const TABS = [
  { key: "all", label: "Semua" },
  { key: "preorder", label: "Pre-Order" },
  { key: "issue", label: "Perlu Perhatian" },
] as const;

type TabKey = (typeof TABS)[number]["key"];
const PAGE_SIZE = 20;

function fulfillmentLabel(f: string) {
  if (f === "preorder") return "Pre-Order";
  if (f === "mixed") return "Campuran";
  return "Ready Stock";
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export default function OrdersListPage() {
  const [tab, setTab] = useState<TabKey>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<OrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // API cuma dukung 1 status per query (lihat admin/src/app/api/orders/route.ts) — tab
      // "Perlu Perhatian" perlu 2 status sekaligus (stock_shortfall & cancelled), jadi digabung
      // di client dari dua request terpisah, tanpa paginasi server untuk tab itu.
      if (tab === "issue") {
        const [shortfall, cancelled] = await Promise.all([
          listOrders({ status: "stock_shortfall", q: q || undefined, page: 1, pageSize: 100 }),
          listOrders({ status: "cancelled", q: q || undefined, page: 1, pageSize: 100 }),
        ]);
        const merged = [...shortfall.orders, ...cancelled.orders].sort(
          (a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime()
        );
        setRows(merged);
        setTotal(merged.length);
      } else if (tab === "preorder") {
        // fulfillmentType juga belum bisa difilter server-side — ambil batch lebih besar lalu filter di client.
        const res = await listOrders({ q: q || undefined, page: 1, pageSize: 100 });
        const filtered = res.orders.filter((o) => o.fulfillmentType === "preorder");
        setRows(filtered);
        setTotal(filtered.length);
      } else {
        const res = await listOrders({ q: q || undefined, page, pageSize: PAGE_SIZE });
        setRows(res.orders);
        setTotal(res.total);
      }
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal memuat daftar order.");
    } finally {
      setLoading(false);
    }
  }, [tab, q, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const showPager = tab === "all";
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <PageHeader moduleId="orders" />

      <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
        <div className="seg w-fit">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={cn("seg-opt", tab === t.key && "seg-active")}
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          className="input"
          style={{ maxWidth: 260 }}
          placeholder="Cari no. order atau email..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {error && <div className="text-accent-700 text-[13px] mb-3">{error}</div>}

      <div className="card p-0">
        <table className="table">
          <thead>
            <tr>
              <th>No. Order</th>
              <th>Pelanggan</th>
              <th>Status</th>
              <th>Fulfillment</th>
              <th className="text-right">Total</th>
              <th>Tanggal</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted text-center py-6">
                  Memuat...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted text-center py-6">
                  Tidak ada order.
                </td>
              </tr>
            ) : (
              rows.map((o) => {
                const [statusLabel, tagClass] = orderStatusInfo(o.status);
                return (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/order/${o.id}`}>{o.orderNumber}</Link>
                    </td>
                    <td>
                      {o.email}
                      <div className="text-xs text-muted">{o.phone}</div>
                    </td>
                    <td>
                      <span className={`tag ${tagClass}`}>{statusLabel}</span>
                    </td>
                    <td>{fulfillmentLabel(o.fulfillmentType)}</td>
                    <td className="text-right tabular-nums">{fmtIDR(o.grandTotalIdr)}</td>
                    <td className="text-muted">{fmtDate(o.placedAt)}</td>
                    <td>
                      <Link href={`/order/${o.id}`} className="btn btn-ghost">
                        Detail
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {showPager && total > 0 && (
        <div className="flex justify-between items-center mt-4 text-[13px] text-muted">
          <span>
            Halaman {page} dari {totalPages} &middot; {total} order
          </span>
          <div className="flex gap-2">
            <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Sebelumnya
            </button>
            <button
              className="btn btn-ghost"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
