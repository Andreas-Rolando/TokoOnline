"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Container } from "@/components/container";
import { MixCartWarning } from "@/components/mix-cart-warning";
import { btnDark, btnPrimary, cn } from "@/components/ui";
import { useCart } from "@/lib/cart-context";
import { useCartQuote } from "@/lib/use-cart-quote";
import { fmtIDR } from "@/lib/format";
import type { ShippingRate } from "@/lib/types";
import { PAYMENT_METHODS } from "@/lib/shipping";

const inputCls =
  "min-h-[38px] px-3 text-sm bg-transparent border border-divider rounded-md focus-visible:border-accent focus-visible:outline-none";
const textareaCls =
  "min-h-[70px] px-3 py-2 text-sm bg-transparent border border-divider rounded-md font-body resize-y focus-visible:border-accent focus-visible:outline-none";

export default function CheckoutPage() {
  const router = useRouter();
  const cart = useCart();

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [province, setProvince] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [addressLine, setAddressLine] = useState("");

  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [ratesLoading, setRatesLoading] = useState(false);
  const [ratesError, setRatesError] = useState("");
  const [selectedRateIdx, setSelectedRateIdx] = useState<number | null>(null);

  const [paymentId, setPaymentId] = useState(PAYMENT_METHODS[0].id);
  const [poAck, setPoAck] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState("");

  const quoteItems = useMemo(() => cart.items.map((ci) => ({ variantId: ci.variantId, qty: ci.qty })), [cart.items]);
  const selectedRate = selectedRateIdx !== null ? rates[selectedRateIdx] : null;
  const quote = useCartQuote({
    items: quoteItems,
    shippingIdr: selectedRate?.costIdr ?? 0,
    promoCode: cart.promoCode,
    customerEmail: email || undefined,
  });
  const mixedCartError = quote.error === "MIXED_CART_NOT_ALLOWED";

  const preorderItem = cart.items.find((ci) => ci.isPreorder);
  const placeOrderDisabled =
    placing ||
    !selectedRate ||
    !quote.totals ||
    (cart.hasPreorderItem && !poAck) ||
    !email ||
    !phone ||
    !recipientName ||
    !province ||
    !city ||
    !district ||
    !postalCode ||
    !addressLine;

  async function fetchRates() {
    if (!postalCode || cart.items.length === 0) return;
    setRatesLoading(true);
    setRatesError("");
    setSelectedRateIdx(null);
    try {
      const res = await fetch("/api/shipping/rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinationPostalCode: postalCode,
          items: quoteItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRatesError(data.error ?? "Tidak bisa memuat ongkir.");
        setRates([]);
        return;
      }
      setRates(data.rates ?? []);
      if ((data.rates ?? []).length > 0) setSelectedRateIdx(0);
    } catch {
      setRatesError("Tidak bisa menghubungi server ongkir.");
      setRates([]);
    } finally {
      setRatesLoading(false);
    }
  }

  async function handlePlaceOrder() {
    if (placeOrderDisabled || !selectedRate) return;
    setPlacing(true);
    setPlaceError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          phone,
          customerName: recipientName,
          items: quoteItems,
          shippingAddress: { recipientName, phone, province, city, district, postalCode, addressLine },
          shippingMethod: {
            courierCode: selectedRate.courierCode,
            serviceCode: selectedRate.serviceCode,
            serviceName: selectedRate.serviceName,
            costIdr: selectedRate.costIdr,
          },
          paymentMethod: paymentId,
          ...(cart.promoCode ? { promoCode: cart.promoCode } : {}),
          ...(cart.hasPreorderItem ? { agreedPreorderTerms: poAck } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPlaceError(
          data.error === "PREORDER_CONSENT_REQUIRED"
            ? "Centang dulu persetujuan estimasi kirim pre-order."
            : data.error === "MIXED_CART_NOT_ALLOWED"
              ? "Keranjang berisi campuran ready-stock dan pre-order."
              : data.error?.startsWith("INSUFFICIENT_STOCK")
                ? "Stok tidak cukup untuk salah satu item, coba kurangi qty."
                : (data.error ?? "Gagal membuat pesanan. Coba lagi.")
        );
        return;
      }
      cart.clearCart();
      const redirectUrl: string | undefined = data.payment?.redirectUrl;
      // order.orderNumber contains literal "/" (INV/20260811/0001) — must be encoded to stay
      // in a single [orderNumber] path segment. redirectUrl from the API is already encoded.
      router.push(redirectUrl || `/mock-payment/${encodeURIComponent(data.order.orderNumber)}`);
    } catch {
      setPlaceError("Tidak bisa menghubungi server. Coba lagi.");
    } finally {
      setPlacing(false);
    }
  }

  if (cart.hydrated && cart.items.length === 0) {
    return (
      <Container className="pt-5 pb-16 text-center">
        <h1 className="mb-3">Checkout</h1>
        <p className="opacity-60 mb-4">Keranjang kamu masih kosong.</p>
        <Link href="/" className={btnPrimary}>
          Mulai Belanja
        </Link>
      </Container>
    );
  }

  return (
    <Container className="pt-5 pb-16" maxWidth={1100}>
      <h1 className="mb-5">Checkout</h1>

      {(cart.warning || mixedCartError) && <MixCartWarning onDismiss={cart.dismissWarning} />}

      <div className="grid gap-8 items-start" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))" }}>
        <div className="flex flex-col gap-6">
          <section>
            <h4 className="mb-2.5">1. Kontak</h4>
            <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
              <input
                type="tel"
                placeholder="Nomor WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="text-xs opacity-60 mt-2">Checkout tanpa akun.</div>
          </section>

          <section>
            <h4 className="mb-2.5">2. Alamat Pengiriman</h4>
            <div className="flex flex-col gap-2.5">
              <input
                type="text"
                placeholder="Nama penerima"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className={inputCls}
              />
              <div className="grid gap-2.5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                <input
                  type="text"
                  placeholder="Provinsi"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Kota/Kabupaten"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Kecamatan"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Kode Pos"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  onBlur={fetchRates}
                  className={inputCls}
                />
              </div>
              <textarea
                placeholder="Alamat lengkap (jalan, no rumah, RT/RW, patokan)"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className={textareaCls}
              />
            </div>
          </section>

          <section>
            <h4 className="mb-2.5">3. Metode Pengiriman</h4>
            {postalCode === "" ? (
              <div className="text-xs opacity-60">Isi kode pos dulu untuk melihat ongkir.</div>
            ) : ratesLoading ? (
              <div className="text-xs opacity-60">Menghitung ongkir...</div>
            ) : ratesError ? (
              <div className="text-xs text-danger">{ratesError}</div>
            ) : rates.length === 0 ? (
              <button type="button" onClick={fetchRates} className={btnPrimary}>
                Cek Ongkir
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                {rates.map((r, idx) => {
                  const selected = selectedRateIdx === idx;
                  return (
                    <label
                      key={`${r.courierCode}-${r.serviceCode}`}
                      className={cn(
                        "flex items-center justify-between rounded-md px-3 py-2.5 cursor-pointer border",
                        selected ? "border-accent" : "border-divider"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="shipping"
                          checked={selected}
                          onChange={() => setSelectedRateIdx(idx)}
                          className="w-4 h-4 accent-accent"
                        />
                        <div>
                          <div className="text-sm">
                            {r.courierName} {r.serviceName}
                          </div>
                          <div className="text-[11px] opacity-60">{r.etaText}</div>
                        </div>
                      </div>
                      <div className="text-[13px] font-semibold">
                        {r.costIdr === 0 ? "Gratis" : fmtIDR(r.costIdr)}
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h4 className="mb-2.5">4. Metode Pembayaran</h4>
            <div className="flex flex-col gap-2">
              {PAYMENT_METHODS.map((o) => {
                const selected = paymentId === o.id;
                return (
                  <label
                    key={o.id}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2.5 cursor-pointer border",
                      selected ? "border-accent" : "border-divider"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="payment"
                        checked={selected}
                        onChange={() => setPaymentId(o.id)}
                        className="w-4 h-4 accent-accent"
                      />
                      <div className="text-sm">{o.name}</div>
                    </div>
                    <div className="text-[11px] opacity-60">{o.note}</div>
                  </label>
                );
              })}
            </div>
          </section>

          {cart.hasPreorderItem && (
            <label className="flex items-start gap-2.5 border border-accent bg-accent/[0.08] rounded-md px-3.5 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={poAck}
                onChange={() => setPoAck((v) => !v)}
                className="mt-0.5 w-4 h-4 accent-accent"
              />
              <span className="text-[13px]">
                Saya paham item pre-order di pesanan ini estimasi tiba{" "}
                <b>
                  {preorderItem?.preorderEtaDate
                    ? new Date(preorderItem.preorderEtaDate).toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : "-"}
                </b>{" "}
                dan akan diproses setelah barang datang.
              </span>
            </label>
          )}
        </div>

        <div className="border border-divider rounded-md p-[18px] sticky top-[120px]">
          <h4 className="mb-3">Ringkasan Pesanan</h4>
          <div className="flex flex-col gap-2 mb-3 max-h-[180px] overflow-y-auto">
            {cart.items.map((line) => (
              <div key={line.variantId} className="flex justify-between text-xs">
                <span className="opacity-75">
                  {line.productName} ({line.variantLabel}) ×{line.qty}
                </span>
                <span>{fmtIDR(line.unitPriceIdr * line.qty)}</span>
              </div>
            ))}
          </div>

          {quote.totals ? (
            <>
              <div className="border-t border-divider pt-2.5 flex flex-col gap-1.5">
                <div className="flex justify-between text-[13px]">
                  <span className="opacity-70">Subtotal</span>
                  <span>{fmtIDR(quote.totals.subtotalIdr)}</span>
                </div>
                {quote.totals.discountIdr > 0 && (
                  <div className="flex justify-between text-[13px]">
                    <span className="opacity-70">Diskon</span>
                    <span className="text-accent-700">−{fmtIDR(quote.totals.discountIdr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[13px]">
                  <span className="opacity-70">Ongkir</span>
                  <span>
                    {!selectedRate
                      ? "Pilih metode kirim"
                      : quote.totals.shippingIdr === 0
                        ? "Gratis"
                        : fmtIDR(quote.totals.shippingIdr)}
                  </span>
                </div>
                <div className="flex justify-between text-[13px]">
                  <span className="opacity-70">PPN</span>
                  <span>{fmtIDR(quote.totals.taxIdr)}</span>
                </div>
                <div className="opacity-60 text-[11px]">Sudah termasuk dalam harga produk di atas.</div>
              </div>
              <div className="border-t border-divider pt-2.5 mt-2 flex justify-between items-baseline">
                <span className="font-heading font-semibold">Total Bayar</span>
                <span className="font-heading font-semibold text-xl">{fmtIDR(quote.totals.grandTotalIdr)}</span>
              </div>
            </>
          ) : quote.loading ? (
            <div className="text-xs opacity-60 py-2">Menghitung total...</div>
          ) : mixedCartError ? (
            <div className="text-xs text-danger py-2">
              Keranjang berisi barang ready-stock dan pre-order — selesaikan salah satu dulu.
            </div>
          ) : null}

          {placeError && <div className="text-xs text-danger mt-2.5">{placeError}</div>}

          <button onClick={handlePlaceOrder} disabled={placeOrderDisabled} className={`${btnDark} mt-3.5`}>
            {placing ? "Memproses..." : "Bayar Sekarang"}
          </button>
          <div className="text-[11px] opacity-55 text-center mt-2">
            Checkout aman via Midtrans · data kartu tidak tersimpan di server kami
          </div>
        </div>
      </div>
    </Container>
  );
}
