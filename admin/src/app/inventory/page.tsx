"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import {
  createMovement,
  fetchInventory,
  fetchMovements,
  type InventoryMovementRow,
  type InventoryReason,
  type InventoryRow,
} from "@/lib/api/inventory";
import { ApiRequestError } from "@/lib/api/client";

const REASON_OPTIONS: { value: InventoryReason; label: string }[] = [
  { value: "restock", label: "Restock" },
  { value: "damage", label: "Rusak" },
  { value: "correction", label: "Koreksi" },
  { value: "adjustment", label: "Penyesuaian lain" },
];

type AdjustState = { variantId: number; sku: string; qty: string; reason: InventoryReason | ""; note: string; error: string; saving: boolean };

function fmtWhen(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function InventoryPage() {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<InventoryMovementRow[]>([]);
  const [q, setQ] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adjust, setAdjust] = useState<AdjustState | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [inv, mov] = await Promise.all([fetchInventory({ q: q || undefined, lowStock: lowStockOnly }), fetchMovements()]);
      setRows(inv);
      setMovements(mov);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Gagal memuat data inventory.");
    } finally {
      setLoading(false);
    }
  }, [q, lowStockOnly]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce pencarian
    return () => clearTimeout(t);
  }, [load]);

  async function submitAdjust() {
    if (!adjust) return;
    const qty = parseInt(adjust.qty, 10);
    if (!adjust.reason || !qty || Number.isNaN(qty)) {
      setAdjust({ ...adjust, error: "Alasan dan jumlah (bukan nol) wajib diisi." });
      return;
    }
    if (!adjust.note.trim()) {
      setAdjust({ ...adjust, error: "Catatan wajib diisi — dipakai sebagai keterangan pergerakan di ledger." });
      return;
    }
    setAdjust({ ...adjust, saving: true, error: "" });
    try {
      await createMovement({ variantId: adjust.variantId, delta: qty, reason: adjust.reason, note: adjust.note.trim() });
      setAdjust(null);
      await load();
    } catch (err) {
      setAdjust({
        ...adjust,
        saving: false,
        error: err instanceof ApiRequestError ? err.message : "Gagal menyimpan penyesuaian stok.",
      });
    }
  }

  return (
    <div>
      <PageHeader moduleId="inventory" />

      <div className="flex gap-3 items-center mb-4 flex-wrap">
        <input
          className="input"
          style={{ maxWidth: 280 }}
          placeholder="Cari SKU atau nama produk..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <label className="flex items-center gap-2 text-[13px] text-muted">
          <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
          Hanya stok menipis / habis
        </label>
      </div>

      {error && <div className="text-accent-700 text-[13px] mb-3">{error}</div>}

      <div className="grid gap-6" style={{ gridTemplateColumns: "1.3fr 1fr" }}>
        <div className="card p-0">
          <div className="card-title px-5 pt-5">Stok per Varian</div>
          <table className="table">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Produk</th>
                <th className="text-right">Di Tangan</th>
                <th className="text-right">Direservasi</th>
                <th className="text-right">Tersedia</th>
                <th>Lokasi</th>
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
                    Tidak ada varian ditemukan.
                  </td>
                </tr>
              ) : (
                rows.map((v) => {
                  const reserved = Math.max(0, v.stockOnHand - v.available);
                  return (
                    <tr key={v.variantId}>
                      <td>{v.sku}</td>
                      <td>
                        {v.productName} — {v.label}
                        {v.isPreorder && <span className="tag tag-accent-2 ml-2">Pre-Order</span>}
                      </td>
                      <td className="text-right">{v.stockOnHand}</td>
                      <td className="text-right">{reserved}</td>
                      <td className="text-right">
                        <span className={v.outOfStock ? "text-accent-700 font-semibold" : v.lowStock ? "text-accent-700 font-semibold" : ""}>
                          {v.available}
                        </span>
                      </td>
                      <td>Gudang Utama</td>
                      <td>
                        <button
                          className="btn btn-ghost"
                          onClick={() =>
                            setAdjust({ variantId: v.variantId, sku: v.sku, qty: "", reason: "", note: "", error: "", saving: false })
                          }
                        >
                          Sesuaikan
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-title mb-3">Riwayat Pergerakan</div>
          {movements.length === 0 && <div className="text-muted text-[13px]">Belum ada pergerakan stok.</div>}
          {movements.slice(0, 10).map((m) => (
            <div key={m.id} className="py-2 border-b border-divider text-[13px] last:border-b-0">
              <div className="flex justify-between">
                <strong>{m.variant.sku}</strong>
                <span className={m.delta > 0 ? "text-accent-700" : "text-muted"}>
                  {m.delta > 0 ? "+" : ""}
                  {m.delta}
                </span>
              </div>
              <div className="text-muted">
                {m.reason} &middot; {m.actor?.email ?? "Sistem"} &middot; {fmtWhen(m.createdAt)}
              </div>
              {m.note && <div className="text-muted italic">&ldquo;{m.note}&rdquo;</div>}
            </div>
          ))}
        </div>
      </div>

      {adjust && (
        <Dialog
          title={`Penyesuaian Stok — ${adjust.sku}`}
          onClose={() => (adjust.saving ? undefined : setAdjust(null))}
          actions={
            <>
              <button className="btn btn-ghost" disabled={adjust.saving} onClick={() => setAdjust(null)}>
                Batal
              </button>
              <button className="btn btn-primary" disabled={adjust.saving} onClick={submitAdjust}>
                {adjust.saving ? "Menyimpan..." : "Simpan — masuk Audit Log"}
              </button>
            </>
          }
        >
          <div className="field">
            <label>Perubahan (+/-)</label>
            <input
              className="input"
              placeholder="mis. -2 atau 10"
              value={adjust.qty}
              onChange={(e) => setAdjust({ ...adjust, qty: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Alasan (wajib)</label>
            <select
              className="input"
              value={adjust.reason}
              onChange={(e) => setAdjust({ ...adjust, reason: e.target.value as InventoryReason })}
            >
              <option value="">Pilih alasan</option>
              {REASON_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Catatan (wajib)</label>
            <textarea
              className="input"
              rows={2}
              value={adjust.note}
              onChange={(e) => setAdjust({ ...adjust, note: e.target.value })}
            />
          </div>
          {adjust.error && <div className="text-accent-700 text-[13px]">{adjust.error}</div>}
        </Dialog>
      )}
    </div>
  );
}
