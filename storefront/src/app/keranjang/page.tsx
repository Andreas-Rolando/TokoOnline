"use client";

import { useState } from "react";
import Link from "next/link";
import { Footer } from "@/components/footer";
import { Container } from "@/components/container";
import { MixCartWarning } from "@/components/mix-cart-warning";
import { Plate } from "@/components/plate";
import { useCart } from "@/lib/cart-context";
import { useCartQuote } from "@/lib/use-cart-quote";
import { fmtIDR } from "@/lib/format";
import { btnDark, btnPrimary } from "@/components/ui";

export default function CartPage() {
  const cart = useCart();
  const [promoInput, setPromoInput] = useState("");

  const quoteItems = cart.items.map((ci) => ({ variantId: ci.variantId, qty: ci.qty }));
  const quote = useCartQuote({ items: quoteItems, promoCode: cart.promoCode });
  const mixedCartError = quote.error === "MIXED_CART_NOT_ALLOWED";

  return (
    <div>
      <Container className="pt-5 pb-16">
        <h1 className="mb-5">Keranjang</h1>

        {(cart.warning || mixedCartError) && (
          <MixCartWarning onDismiss={cart.dismissWarning} />
        )}

        {!cart.hydrated ? null : cart.items.length > 0 ? (
          <div
            className="grid gap-8 items-start"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}
          >
            <div className="flex flex-col gap-3.5">
              {cart.items.map((line) => (
                <div key={line.variantId} className="flex gap-3.5 border-b border-divider pb-3.5">
                  <Plate aspect="1/1" borderWidth={3} className="w-16 h-16 flex-none" />
                  <div className="flex-1">
                    <div className="flex justify-between gap-2">
                      <div>
                        <div className="font-heading font-semibold text-base">{line.productName}</div>
                        <div className="text-xs opacity-60">{line.variantLabel}</div>
                        {line.isPreorder && (
                          <div className="text-[11px] text-accent-700 mt-0.5">
                            Pre-Order · ETA{" "}
                            {line.preorderEtaDate
                              ? new Date(line.preorderEtaDate).toLocaleDateString("id-ID", {
                                  day: "numeric",
                                  month: "long",
                                  year: "numeric",
                                })
                              : "-"}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => cart.removeItem(line.variantId)}
                        aria-label="Hapus"
                        className="bg-transparent border-none cursor-pointer text-text/50 h-fit"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-2.5">
                      <div className="flex items-center border border-divider rounded-md">
                        <button
                          onClick={() => cart.decItem(line.variantId)}
                          className="w-7 h-7 bg-transparent border-none cursor-pointer"
                        >
                          −
                        </button>
                        <div className="w-[26px] text-center text-[13px]">{line.qty}</div>
                        <button
                          onClick={() => cart.incItem(line.variantId)}
                          className="w-7 h-7 bg-transparent border-none cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <div className="font-semibold font-heading">
                        {fmtIDR(line.unitPriceIdr * line.qty)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border border-divider rounded-md p-[18px] sticky top-[120px]">
              <h4 className="mb-3.5">Ringkasan</h4>
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  placeholder="Kode promo"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  className="flex-1 min-h-[34px] px-2.5 text-[13px] bg-transparent border border-divider rounded-md focus-visible:border-accent focus-visible:outline-none"
                />
                <button
                  onClick={() => cart.applyPromo(promoInput)}
                  disabled={cart.promoChecking}
                  className="text-[13px] text-accent border border-accent bg-transparent px-3.5 rounded-md cursor-pointer hover:bg-accent/12 disabled:opacity-50"
                >
                  {cart.promoChecking ? "..." : "Pakai"}
                </button>
              </div>
              {cart.promoError && (
                <div className="text-xs text-danger mb-2.5">{cart.promoError}</div>
              )}
              {cart.promoCode && (
                <div className="text-xs text-accent-700 mb-2.5">
                  Kode {cart.promoCode} terpakai
                </div>
              )}

              {quote.totals ? (
                <>
                  <div className="flex justify-between text-[13px] mb-1.5">
                    <span className="opacity-70">Subtotal</span>
                    <span>{fmtIDR(quote.totals.subtotalIdr)}</span>
                  </div>
                  {quote.totals.discountIdr > 0 && (
                    <div className="flex justify-between text-[13px] mb-1.5">
                      <span className="opacity-70">Diskon</span>
                      <span className="text-accent-700">−{fmtIDR(quote.totals.discountIdr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[13px] mb-3">
                    <span className="opacity-70">Ongkir</span>
                    <span className="opacity-60">Dihitung saat checkout</span>
                  </div>
                  <div className="border-t border-divider pt-2.5 flex justify-between items-baseline">
                    <span className="font-heading font-semibold">Total</span>
                    <span className="font-heading font-semibold text-xl">
                      {fmtIDR(quote.totals.subtotalIdr - quote.totals.discountIdr)}
                    </span>
                  </div>
                </>
              ) : quote.loading ? (
                <div className="text-xs opacity-60 py-2">Menghitung total...</div>
              ) : mixedCartError ? (
                <div className="text-xs text-danger py-2">
                  Keranjang berisi barang ready-stock dan pre-order — selesaikan salah satu dulu.
                </div>
              ) : null}

              <Link
                href="/checkout"
                aria-disabled={mixedCartError}
                className={`${btnDark} mt-4 ${mixedCartError ? "pointer-events-none opacity-45" : ""}`}
              >
                Lanjut ke Checkout
              </Link>
            </div>
          </div>
        ) : (
          <div className="text-center py-[70px] px-[18px]">
            <p className="opacity-60 mb-4">Keranjang kamu masih kosong.</p>
            <Link href="/" className={btnPrimary}>
              Mulai Belanja
            </Link>
          </div>
        )}
      </Container>
      <Footer />
    </div>
  );
}
