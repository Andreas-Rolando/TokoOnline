"use client";

import { useState } from "react";
import { Container } from "@/components/container";
import { btnDark, btnPrimary, cn } from "@/components/ui";
import { fmtIDR } from "@/lib/format";
import type { TrackedOrder } from "@/lib/types";

const HAPPY_PATH_STATUSES = ["pending_payment", "paid", "processing", "shipped", "delivered", "completed"] as const;
const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Menunggu Bayar",
  paid: "Dibayar",
  processing: "Diproses",
  waiting_stock: "Menunggu Stok (PO)",
  shipped: "Dikirim",
  delivered: "Diterima",
  completed: "Selesai",
  cancelled: "Dibatalkan",
  refunded: "Direfund",
  stock_shortfall: "Stok Kurang",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

export function TrackingClient() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!orderNumber || !email) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&email=${encodeURIComponent(email)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error === "ORDER_NOT_FOUND" ? "Order tidak ditemukan. Cek lagi nomor order & email-nya." : (data.error ?? "Gagal melacak pesanan."));
        return;
      }
      setOrder(data.order);
    } catch {
      setError("Tidak bisa menghubungi server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setOrder(null);
    setOrderNumber("");
    setEmail("");
    setError("");
  }

  const isTerminalOffPath = order && !HAPPY_PATH_STATUSES.includes(order.status as (typeof HAPPY_PATH_STATUSES)[number]);
  const currentIdx = order ? HAPPY_PATH_STATUSES.indexOf(order.status as (typeof HAPPY_PATH_STATUSES)[number]) : -1;
  const shipment = order?.shipments[0];
  const address = order?.shippingAddressJson;

  return (
    <Container maxWidth={640} className="pt-5 pb-16">
      <h1 className="mb-5">Lacak Pesanan</h1>

      {order ? (
        <div className="border border-divider rounded-md p-5">
          <div className="flex justify-between items-baseline mb-1">
            <div className="font-heading font-semibold text-lg">{order.orderNumber}</div>
            <span className="border border-accent text-accent text-[11px] px-2.5 py-1 rounded-sm">
              {STATUS_LABELS[order.status] ?? order.status}
            </span>
          </div>
          <div className="text-xs opacity-60 mb-[22px]">Dipesan {formatDate(order.placedAt)}</div>

          {isTerminalOffPath ? (
            <div className="text-sm mb-6 opacity-80">
              Order ini berstatus <b>{STATUS_LABELS[order.status] ?? order.status}</b> — di luar alur pengiriman
              normal. Hubungi kami lewat WhatsApp kalau ada pertanyaan.
            </div>
          ) : (
            <div className="flex gap-0 mb-6 overflow-x-auto">
              {HAPPY_PATH_STATUSES.map((key, i) => {
                const done = i < currentIdx;
                const current = i === currentIdx;
                const activeColor = done || current ? "#b68235" : "rgba(32,31,29,0.25)";
                return (
                  <div key={key} className="flex flex-col items-center flex-1 min-w-[78px]">
                    <div
                      className="w-3 h-3 rounded-full mb-1.5"
                      style={{
                        background: done || current ? "#b68235" : "transparent",
                        border: `2px solid ${activeColor}`,
                      }}
                    />
                    <div
                      className={cn(
                        "text-[10px] text-center",
                        current ? "text-accent-700 font-semibold" : done ? "text-text" : "text-text/40"
                      )}
                    >
                      {STATUS_LABELS[key]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-divider pt-3.5 flex flex-col gap-2 mb-4">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between text-[13px]">
                <span className="opacity-75">
                  {item.productName} ({item.variantLabel}) ×{item.qty}
                </span>
                <span>{fmtIDR(item.lineTotalIdr)}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-divider pt-3.5 flex flex-col gap-2">
            {shipment && (
              <>
                <div className="flex justify-between text-[13px]">
                  <span className="opacity-60">Kurir</span>
                  <span>
                    {shipment.courierCode.toUpperCase()} {shipment.serviceName}
                  </span>
                </div>
                <div className="flex justify-between text-[13px]">
                  <span className="opacity-60">No. Resi</span>
                  <span>{shipment.trackingNumber ?? "-"}</span>
                </div>
              </>
            )}
            {address && (
              <div className="flex justify-between text-[13px]">
                <span className="opacity-60">Alamat</span>
                <span className="text-right max-w-[60%]">
                  {address.addressLine}, {address.city}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[13px] font-semibold pt-1">
              <span className="opacity-60 font-normal">Total</span>
              <span>{fmtIDR(order.grandTotalIdr)}</span>
            </div>
          </div>
          <button onClick={reset} className={`${btnPrimary} mt-[18px]`}>
            Cek pesanan lain
          </button>
        </div>
      ) : (
        <div className="border border-divider rounded-md p-5">
          <p className="opacity-75 mb-4 text-[13px]">
            Masukkan nomor pesanan dan email yang dipakai saat checkout. Nggak perlu login.
          </p>
          <div className="flex flex-col gap-2.5">
            <input
              type="text"
              placeholder="Nomor pesanan (mis. INV/20260811/0001)"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              className="min-h-[38px] px-3 text-sm bg-transparent border border-divider rounded-md focus-visible:border-accent focus-visible:outline-none"
            />
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[38px] px-3 text-sm bg-transparent border border-divider rounded-md focus-visible:border-accent focus-visible:outline-none"
            />
            {error && <div className="text-xs text-danger">{error}</div>}
            <button onClick={handleSubmit} disabled={loading} className={btnDark}>
              {loading ? "Mencari..." : "Lacak"}
            </button>
          </div>
        </div>
      )}
    </Container>
  );
}
