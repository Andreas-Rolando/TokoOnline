"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { fmtIDR } from "@/lib/format";

// PRD_1.md §7.1 — Laporan: omzet per periode, produk terlaris, produk mati, rekap PPN, ekspor CSV.
// KPI omzet dipinjam dari GET /api/reports/dashboard (sama seperti Dashboard).
// PRD §8.4 — ekspor CSV rekap PPN per masa pajak lewat GET /api/reports/tax-export?from=&to=.
type DashboardRevenue = {
  revenue: { today: number; week: number; month: number };
};

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function firstDayOfMonth() {
  const now = new Date();
  return isoDate(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
}

export default function ReportsPage() {
  const [revenue, setRevenue] = useState<DashboardRevenue["revenue"] | null>(null);
  const [error, setError] = useState("");

  const [from, setFrom] = useState(firstDayOfMonth());
  const [to, setTo] = useState(isoDate(new Date()));
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reports/dashboard")
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Gagal memuat laporan");
        }
        return res.json() as Promise<DashboardRevenue>;
      })
      .then((json) => {
        if (!cancelled) setRevenue(json.revenue);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Gagal memuat laporan");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function exportTaxCsv() {
    if (!from || !to) {
      setExportError("Pilih tanggal mulai & akhir masa pajak.");
      return;
    }
    setExportError("");
    setExporting(true);
    // Content-Disposition: attachment di response route ini, jadi klik anchor sementara
    // memicu download browser langsung tanpa perlu handle Blob manual.
    const url = `/api/reports/tax-export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => setExporting(false), 1500);
  }

  const kpis = revenue
    ? [
        { label: "Omzet Hari Ini", value: fmtIDR(revenue.today) },
        { label: "Omzet Minggu Ini", value: fmtIDR(revenue.week) },
        { label: "Omzet Bulan Ini", value: fmtIDR(revenue.month) },
      ]
    : [];

  return (
    <div>
      <PageHeader moduleId="reports" />

      {error && <div className="card text-sm text-accent-700 mb-6">Gagal memuat KPI: {error}</div>}

      <div className="grid grid-cols-3 gap-4 mb-6">
        {(revenue ? kpis : [{ label: "Omzet Hari Ini", value: "…" }, { label: "Omzet Minggu Ini", value: "…" }, { label: "Omzet Bulan Ini", value: "…" }]).map(
          (r) => (
            <div key={r.label} className="card">
              <div className="card-kicker">{r.label}</div>
              <div className="font-heading text-[26px] mt-1.5 tabular-nums">{r.value}</div>
            </div>
          )
        )}
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div className="card p-0">
          <div className="card-title px-5 pt-5">Produk Terlaris</div>
          <div className="px-5 pb-5 pt-2.5 text-sm text-muted">
            Belum tersedia — butuh agregat penjualan per produk yang belum ada di API laporan
            (`/api/reports/dashboard` cuma mengembalikan omzet, order per status, dan stok/PO).
          </div>
        </div>

        <div className="card">
          <div className="card-title mb-2.5">Ekspor</div>
          <div className="field">
            <label>Masa Pajak — Dari</label>
            <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label>Masa Pajak — Sampai</label>
            <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2 mt-2">
            <button className="btn btn-secondary btn-block" onClick={exportTaxCsv} disabled={exporting}>
              {exporting ? "Menyiapkan…" : "Rekap PPN per Masa Pajak (CSV)"}
            </button>
            {exportError && <div className="text-xs text-accent-700">{exportError}</div>}
            <button className="btn btn-secondary btn-block" disabled title="Belum tersedia — endpoint API belum ada">
              Omzet per Periode (CSV) — Segera Hadir
            </button>
            <button className="btn btn-secondary btn-block" disabled title="Belum tersedia — endpoint API belum ada">
              Produk Mati &gt;60 Hari (CSV) — Segera Hadir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
