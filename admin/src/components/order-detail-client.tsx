"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRole } from "@/lib/role-context";
import { fmtIDR } from "@/lib/format";
import { ApiRequestError } from "@/lib/api/client";
import {
  ORDER_STATUS_TRANSITIONS,
  REFUND_TRANSITIONS,
  canApproveRefund,
  createRefundRequest,
  getOrder,
  orderStatusInfo,
  updateOrder,
  updateRefundRequest,
  type OrderDetail,
  type OrderStatus,
  type RefundRequestStatus,
  type ShipmentInput,
} from "@/lib/api/orders";

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const REFUND_STATUS_LABEL: Record<RefundRequestStatus, string> = {
  requested: "Diminta",
  approved: "Disetujui — siap transfer manual",
  transferred: "Sudah ditransfer — menunggu konfirmasi pembeli",
  confirmed: "Dikonfirmasi",
  rejected: "Ditolak",
};

const REFUND_ACTION_LABEL: Record<RefundRequestStatus, string> = {
  requested: "Diminta",
  approved: "Setujui",
  rejected: "Tolak",
  transferred: "Tandai Sudah Transfer",
  confirmed: "Konfirmasi Diterima Pembeli",
};

type ShipmentFormState = {
  courierCode: string;
  serviceCode: string;
  serviceName: string;
  trackingNumber: string;
  costIdr: string;
  actualWeightGrams: string;
  volumetricWeightGrams: string;
  chargeableWeightGrams: string;
};

const EMPTY_SHIPMENT_FORM: ShipmentFormState = {
  courierCode: "",
  serviceCode: "",
  serviceName: "",
  trackingNumber: "",
  costIdr: "0",
  actualWeightGrams: "",
  volumetricWeightGrams: "",
  chargeableWeightGrams: "",
};

function shipmentToForm(s: OrderDetail["shipments"][number]): ShipmentFormState {
  return {
    courierCode: s.courierCode,
    serviceCode: s.serviceCode,
    serviceName: s.serviceName,
    trackingNumber: s.trackingNumber ?? "",
    costIdr: String(s.costIdr),
    actualWeightGrams: String(s.actualWeightGrams),
    volumetricWeightGrams: String(s.volumetricWeightGrams),
    chargeableWeightGrams: String(s.chargeableWeightGrams),
  };
}

function parseShipmentForm(f: ShipmentFormState): { input?: ShipmentInput; error?: string } {
  if (!f.courierCode.trim() || !f.serviceCode.trim() || !f.serviceName.trim() || !f.trackingNumber.trim()) {
    return { error: "Kurir, kode layanan, nama layanan, dan no. resi wajib diisi." };
  }
  const costIdr = Number(f.costIdr);
  const actualWeightGrams = Number(f.actualWeightGrams);
  const volumetricWeightGrams = Number(f.volumetricWeightGrams);
  const chargeableWeightGrams = Number(f.chargeableWeightGrams);
  if (!Number.isInteger(costIdr) || costIdr < 0) return { error: "Ongkos kirim harus angka >= 0." };
  if (!Number.isInteger(actualWeightGrams) || actualWeightGrams <= 0) return { error: "Berat aktual (gram) harus angka > 0." };
  if (!Number.isInteger(volumetricWeightGrams) || volumetricWeightGrams <= 0) return { error: "Berat volumetrik (gram) harus angka > 0." };
  if (!Number.isInteger(chargeableWeightGrams) || chargeableWeightGrams <= 0) return { error: "Berat dibebankan (gram) harus angka > 0." };
  return {
    input: {
      courierCode: f.courierCode.trim(),
      serviceCode: f.serviceCode.trim(),
      serviceName: f.serviceName.trim(),
      trackingNumber: f.trackingNumber.trim(),
      costIdr,
      actualWeightGrams,
      volumetricWeightGrams,
      chargeableWeightGrams,
    },
  };
}

export function OrderDetailClient({ orderId }: { orderId: number }) {
  const { role } = useRole();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [statusSelect, setStatusSelect] = useState<OrderStatus | "">("");
  const [statusNote, setStatusNote] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState("");

  const [shipmentForm, setShipmentForm] = useState<ShipmentFormState>(EMPTY_SHIPMENT_FORM);
  const [shipmentSaving, setShipmentSaving] = useState(false);
  const [shipmentError, setShipmentError] = useState("");

  const [internalNoteDraft, setInternalNoteDraft] = useState("");
  const [internalNoteSaving, setInternalNoteSaving] = useState(false);
  const [internalNoteSavedAt, setInternalNoteSavedAt] = useState<number | null>(null);

  const [refundForm, setRefundForm] = useState({ bank: "", account: "", holder: "", amount: "", reason: "" });
  const [refundSaving, setRefundSaving] = useState(false);
  const [refundError, setRefundError] = useState("");
  const [proofKey, setProofKey] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const o = await getOrder(orderId);
      setOrder(o);
      setNotFound(false);
      setLoadError("");
      setStatusSelect("");
      setStatusNote("");
      setInternalNoteDraft(o.internalNote ?? "");
      setShipmentForm(o.shipments.length > 0 ? shipmentToForm(o.shipments[0]) : EMPTY_SHIPMENT_FORM);
      setRefundForm((cur) => ({ ...cur, amount: cur.amount || String(o.grandTotalIdr) }));
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(err instanceof ApiRequestError ? err.message : "Gagal memuat detail order.");
      }
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    // setTimeout defers the (transitive) setState calls out of the effect's synchronous
    // execution — same pattern as the debounced loaders in inventory/page.tsx & order/page.tsx.
    const t = setTimeout(refresh, 0);
    return () => clearTimeout(t);
  }, [refresh]);

  if (loading) {
    return <div className="text-muted py-10 text-center">Memuat order...</div>;
  }

  if (notFound) {
    return (
      <div>
        <Link href="/order" className="btn btn-ghost mb-4 inline-flex">
          &larr; Kembali ke daftar order
        </Link>
        <div className="card text-center py-10 text-muted">Order tidak ditemukan.</div>
      </div>
    );
  }

  if (!order) {
    return (
      <div>
        <Link href="/order" className="btn btn-ghost mb-4 inline-flex">
          &larr; Kembali ke daftar order
        </Link>
        <div className="card text-center py-10 text-accent-700">{loadError || "Gagal memuat order."}</div>
        <button className="btn btn-secondary mt-3" onClick={refresh}>
          Coba lagi
        </button>
      </div>
    );
  }

  const [statusLabel, tagClass] = orderStatusInfo(order.status);
  const allNextStatuses = ORDER_STATUS_TRANSITIONS[order.status] ?? [];
  // "shipped" ditangani lewat kartu Pengiriman (butuh data resi), bukan dropdown generik ini.
  const nextStatuses = allNextStatuses.filter((s) => s !== "shipped");
  const dpp = order.subtotalIdr - order.discountIdr - order.taxIdr;

  const canMarkShipped = allNextStatuses.includes("shipped");
  const hasShipment = order.shipments.length > 0;
  const showRefundSection = canApproveRefund(role) && order.status !== "pending_payment" && order.status !== "expired";
  const activeRefund = order.refundRequests.find((r) => r.status !== "rejected" && r.status !== "confirmed") ?? null;

  async function submitStatus() {
    if (!statusSelect) {
      setStatusError("Pilih status berikutnya.");
      return;
    }
    setStatusSaving(true);
    setStatusError("");
    try {
      await updateOrder(orderId, { status: statusSelect, note: statusNote || undefined });
      await refresh();
    } catch (err) {
      setStatusError(err instanceof ApiRequestError ? err.message : "Gagal memperbarui status.");
    } finally {
      setStatusSaving(false);
    }
  }

  // Menandai "shipped" selalu lewat kartu Pengiriman (butuh data resi lengkap), independen dari
  // dropdown "Ubah Status" di atas — supaya tombolnya tidak diam-diam bergantung state form lain.
  async function markShipped() {
    const { input, error } = parseShipmentForm(shipmentForm);
    if (!input) {
      setShipmentError(error ?? "Data resi tidak lengkap.");
      return;
    }
    setShipmentSaving(true);
    setShipmentError("");
    try {
      await updateOrder(orderId, { status: "shipped", shipment: input });
      await refresh();
    } catch (err) {
      setShipmentError(err instanceof ApiRequestError ? err.message : "Gagal menandai dikirim.");
    } finally {
      setShipmentSaving(false);
    }
  }

  async function submitShipmentOnly() {
    const { input, error } = parseShipmentForm(shipmentForm);
    if (!input) {
      setShipmentError(error ?? "Data resi tidak lengkap.");
      return;
    }
    setShipmentSaving(true);
    setShipmentError("");
    try {
      await updateOrder(orderId, { shipment: input });
      await refresh();
    } catch (err) {
      setShipmentError(err instanceof ApiRequestError ? err.message : "Gagal memperbarui resi.");
    } finally {
      setShipmentSaving(false);
    }
  }

  async function saveInternalNote() {
    setInternalNoteSaving(true);
    try {
      await updateOrder(orderId, { internalNote: internalNoteDraft });
      setInternalNoteSavedAt(Date.now());
      await refresh();
    } catch (err) {
      setLoadError(err instanceof ApiRequestError ? err.message : "Gagal menyimpan catatan internal.");
    } finally {
      setInternalNoteSaving(false);
    }
  }

  async function submitRefund() {
    if (!refundForm.bank.trim() || !refundForm.account.trim() || !refundForm.holder.trim()) {
      setRefundError("Nama bank, nomor rekening, dan nama pemilik wajib diisi.");
      return;
    }
    const amountIdr = Number(refundForm.amount);
    if (!Number.isInteger(amountIdr) || amountIdr <= 0) {
      setRefundError("Jumlah refund harus angka > 0.");
      return;
    }
    setRefundSaving(true);
    setRefundError("");
    try {
      await createRefundRequest(orderId, {
        bankName: refundForm.bank.trim(),
        accountNumber: refundForm.account.trim(),
        accountHolderName: refundForm.holder.trim(),
        amountIdr,
        reason: refundForm.reason || undefined,
      });
      await refresh();
    } catch (err) {
      setRefundError(err instanceof ApiRequestError ? err.message : "Gagal mengajukan refund.");
    } finally {
      setRefundSaving(false);
    }
  }

  async function advanceRefund(next: RefundRequestStatus) {
    if (!activeRefund) return;
    setRefundSaving(true);
    setRefundError("");
    try {
      await updateRefundRequest(orderId, {
        refundId: activeRefund.id,
        status: next,
        proofOfTransferKey: next === "transferred" ? proofKey || undefined : undefined,
      });
      setProofKey("");
      await refresh();
    } catch (err) {
      setRefundError(err instanceof ApiRequestError ? err.message : "Gagal memperbarui status refund.");
    } finally {
      setRefundSaving(false);
    }
  }

  return (
    <div>
      <Link href="/order" className="btn btn-ghost mb-4 inline-flex">
        &larr; Kembali ke daftar order
      </Link>

      <div className="grid gap-6" style={{ gridTemplateColumns: "1fr 340px" }}>
        <div className="flex flex-col gap-6">
          <div className="card">
            <div className="flex justify-between items-baseline">
              <div className="card-title">{order.orderNumber}</div>
              <span className={`tag ${tagClass}`}>{statusLabel}</span>
            </div>
            <div className="text-[13px] text-muted mt-1">
              {order.email} &middot; {order.phone} &middot; {fmtDateTime(order.placedAt)}
            </div>

            <table className="table mt-4">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Harga</th>
                  <th className="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td>
                      {it.productName}
                      <div className="text-xs text-muted">
                        {it.variantLabel} &middot; {it.sku}
                        {it.isPreorder && " · Pre-Order"}
                      </div>
                    </td>
                    <td className="text-right">{it.qty}</td>
                    <td className="text-right tabular-nums">{fmtIDR(it.unitPriceIdr)}</td>
                    <td className="text-right tabular-nums">{fmtIDR(it.lineTotalIdr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-divider mt-3 pt-3 flex flex-col gap-1 text-sm max-w-[280px] ml-auto">
              <div className="flex justify-between gap-2">
                <span>Subtotal</span>
                <span className="tabular-nums">{fmtIDR(order.subtotalIdr)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Diskon</span>
                <span className="tabular-nums">-{fmtIDR(order.discountIdr)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>DPP (harga jual)</span>
                <span className="tabular-nums">{fmtIDR(dpp)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>PPN</span>
                <span className="tabular-nums">{fmtIDR(order.taxIdr)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>Ongkir</span>
                <span className="tabular-nums">{fmtIDR(order.shippingIdr)}</span>
              </div>
              <div className="flex justify-between gap-2 font-semibold border-t border-divider pt-1.5">
                <span>Total</span>
                <span className="tabular-nums">{fmtIDR(order.grandTotalIdr)}</span>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title mb-2.5">Riwayat Status</div>
            {order.statusLogs.length === 0 && <div className="text-muted text-[13px]">Belum ada riwayat.</div>}
            {order.statusLogs.map((l) => (
              <div key={l.id} className="flex gap-2.5 py-1.5 text-[13px]">
                <span className="text-muted w-[150px] flex-shrink-0">{fmtDateTime(l.createdAt)}</span>
                <span>
                  {orderStatusInfo(l.fromStatus ?? "—")[0]} &rarr; <strong>{orderStatusInfo(l.toStatus)[0]}</strong> (
                  {l.actor?.email ?? "Sistem"})
                  {l.note && <span className="text-muted"> — {l.note}</span>}
                </span>
              </div>
            ))}
          </div>

          {order.payments.length > 0 && (
            <div className="card">
              <div className="card-title mb-2.5">Pembayaran</div>
              {order.payments.map((p) => (
                <div key={p.id} className="flex justify-between py-1.5 text-[13px] border-b border-divider last:border-b-0">
                  <span>
                    {p.gateway} &middot; {p.method}
                  </span>
                  <span className="tabular-nums">
                    {fmtIDR(p.amountIdr)} &middot; {p.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {showRefundSection && (
            <div className="card">
              <div className="card-title mb-2.5">Refund Manual (VA/QRIS tidak bisa ditarik balik otomatis)</div>

              {activeRefund ? (
                <>
                  <div className="text-[13px] grid gap-1 mb-2">
                    <div>
                      Bank: <strong>{activeRefund.bankName}</strong>
                    </div>
                    <div>
                      Rekening: <strong>{activeRefund.accountNumber}</strong> a.n. {activeRefund.accountHolderName}
                    </div>
                    <div>Jumlah: {fmtIDR(activeRefund.amountIdr)}</div>
                    <div>
                      Status: <strong>{REFUND_STATUS_LABEL[activeRefund.status]}</strong>
                    </div>
                  </div>

                  {activeRefund.status === "approved" && (
                    <div className="field">
                      <label>Kode/Referensi Bukti Transfer (opsional)</label>
                      <input className="input" value={proofKey} onChange={(e) => setProofKey(e.target.value)} />
                    </div>
                  )}

                  {refundError && <div className="text-accent-700 text-[13px] mb-2">{refundError}</div>}

                  <div className="flex gap-2 flex-wrap">
                    {(REFUND_TRANSITIONS[activeRefund.status] ?? []).map((next) => (
                      <button
                        key={next}
                        className={next === "rejected" ? "btn btn-ghost" : "btn btn-primary"}
                        disabled={refundSaving}
                        onClick={() => advanceRefund(next)}
                      >
                        {REFUND_ACTION_LABEL[next]}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="field">
                    <label>Nama Bank</label>
                    <input
                      className="input"
                      value={refundForm.bank}
                      onChange={(e) => setRefundForm({ ...refundForm, bank: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Nomor Rekening</label>
                    <input
                      className="input"
                      value={refundForm.account}
                      onChange={(e) => setRefundForm({ ...refundForm, account: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Nama Pemilik Rekening</label>
                    <input
                      className="input"
                      value={refundForm.holder}
                      onChange={(e) => setRefundForm({ ...refundForm, holder: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Jumlah Refund (Rp)</label>
                    <input
                      className="input"
                      value={refundForm.amount}
                      onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Alasan (opsional)</label>
                    <input
                      className="input"
                      value={refundForm.reason}
                      onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                    />
                  </div>
                  {refundError && <div className="text-accent-700 text-[13px] mb-2">{refundError}</div>}
                  <button className="btn btn-primary" disabled={refundSaving} onClick={submitRefund}>
                    {refundSaving ? "Mengajukan..." : "Ajukan Refund"}
                  </button>
                </>
              )}

              {order.refundRequests.length > (activeRefund ? 1 : 0) && (
                <div className="text-xs text-muted mt-3 pt-3 border-t border-divider">
                  Riwayat refund sebelumnya:{" "}
                  {order.refundRequests
                    .filter((r) => r.id !== activeRefund?.id)
                    .map((r) => `${REFUND_STATUS_LABEL[r.status]} (${fmtIDR(r.amountIdr)})`)
                    .join(", ")}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <div className="card">
            <div className="card-title mb-2.5">Ubah Status</div>
            {nextStatuses.length === 0 && !canMarkShipped ? (
              <div className="text-[13px] text-muted">Status akhir — tidak ada transisi lanjutan.</div>
            ) : (
              <>
                {nextStatuses.length > 0 ? (
                  <>
                    <select className="input" value={statusSelect} onChange={(e) => setStatusSelect(e.target.value as OrderStatus)}>
                      <option value="">Pilih status berikutnya...</option>
                      {nextStatuses.map((s) => (
                        <option key={s} value={s}>
                          {orderStatusInfo(s)[0]}
                        </option>
                      ))}
                    </select>
                    <div className="field mt-2">
                      <label>Catatan (opsional)</label>
                      <textarea className="input" rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
                    </div>
                    {statusError && <div className="text-accent-700 text-[13px] mb-2">{statusError}</div>}
                    <button className="btn btn-primary btn-block mt-1" disabled={statusSaving || !statusSelect} onClick={submitStatus}>
                      {statusSaving ? "Menyimpan..." : "Perbarui Status"}
                    </button>
                  </>
                ) : null}
                {canMarkShipped && (
                  <div className="text-xs text-muted mt-2">
                    Untuk menandai &ldquo;Dikirim&rdquo;, lengkapi data resi di kartu Pengiriman.
                  </div>
                )}
              </>
            )}
          </div>

          <div className="card">
            <div className="card-title mb-2.5">Pengiriman</div>
            {!canMarkShipped && !hasShipment ? (
              <div className="text-[13px] text-muted">Tersedia setelah order berstatus &ldquo;Diproses&rdquo;.</div>
            ) : (
              <>
                <div className="field">
                  <label>Kode Kurir</label>
                  <input
                    className="input"
                    placeholder="mis. jne"
                    value={shipmentForm.courierCode}
                    onChange={(e) => setShipmentForm({ ...shipmentForm, courierCode: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Kode Layanan</label>
                  <input
                    className="input"
                    placeholder="mis. reg"
                    value={shipmentForm.serviceCode}
                    onChange={(e) => setShipmentForm({ ...shipmentForm, serviceCode: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Nama Layanan</label>
                  <input
                    className="input"
                    placeholder="mis. JNE Reguler"
                    value={shipmentForm.serviceName}
                    onChange={(e) => setShipmentForm({ ...shipmentForm, serviceName: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>No. Resi</label>
                  <input
                    className="input"
                    placeholder="Input resi"
                    value={shipmentForm.trackingNumber}
                    onChange={(e) => setShipmentForm({ ...shipmentForm, trackingNumber: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Ongkos Kirim (Rp)</label>
                  <input
                    className="input"
                    value={shipmentForm.costIdr}
                    onChange={(e) => setShipmentForm({ ...shipmentForm, costIdr: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="field">
                    <label>Berat Aktual (g)</label>
                    <input
                      className="input"
                      value={shipmentForm.actualWeightGrams}
                      onChange={(e) => setShipmentForm({ ...shipmentForm, actualWeightGrams: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Berat Volumetrik (g)</label>
                    <input
                      className="input"
                      value={shipmentForm.volumetricWeightGrams}
                      onChange={(e) => setShipmentForm({ ...shipmentForm, volumetricWeightGrams: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Berat Dibebankan (g)</label>
                    <input
                      className="input"
                      value={shipmentForm.chargeableWeightGrams}
                      onChange={(e) => setShipmentForm({ ...shipmentForm, chargeableWeightGrams: e.target.value })}
                    />
                  </div>
                </div>
                {shipmentError && <div className="text-accent-700 text-[13px] mb-2">{shipmentError}</div>}
                {canMarkShipped ? (
                  <button className="btn btn-primary btn-block" disabled={shipmentSaving} onClick={markShipped}>
                    {shipmentSaving ? "Menyimpan..." : "Tandai Dikirim & Simpan Resi"}
                  </button>
                ) : (
                  <button className="btn btn-secondary btn-block" disabled={shipmentSaving} onClick={submitShipmentOnly}>
                    {shipmentSaving ? "Menyimpan..." : "Perbarui Resi"}
                  </button>
                )}
              </>
            )}
          </div>

          <div className="card">
            <div className="card-title mb-2">Catatan Internal</div>
            <textarea
              className="input"
              rows={3}
              placeholder="Catatan untuk tim..."
              value={internalNoteDraft}
              onChange={(e) => setInternalNoteDraft(e.target.value)}
            />
            <button className="btn btn-secondary btn-block mt-2" disabled={internalNoteSaving} onClick={saveInternalNote}>
              {internalNoteSaving ? "Menyimpan..." : "Simpan Catatan"}
            </button>
            {internalNoteSavedAt && <div className="text-xs text-muted mt-1">Tersimpan.</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
