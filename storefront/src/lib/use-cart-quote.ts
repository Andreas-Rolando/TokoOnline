"use client";

// POST /api/cart/quote is the authoritative price/tax/discount calculator (PRD §8.3) — this
// hook is the single place keranjang/checkout call it from, debounced on item/shipping/promo
// changes, so the numbers shown always match what /api/checkout would actually charge.
import { useEffect, useRef, useState } from "react";
import type { QuotePromoInfo, QuoteTotals } from "./types";

export type CartQuoteState = {
  totals: QuoteTotals | null;
  promo: QuotePromoInfo;
  loading: boolean;
  error: string | null;
};

export function useCartQuote(params: {
  items: { variantId: number; qty: number }[];
  shippingIdr?: number;
  promoCode?: string | null;
  customerEmail?: string;
}): CartQuoteState {
  const [state, setState] = useState<CartQuoteState>({ totals: null, promo: null, loading: false, error: null });
  const itemsKey = JSON.stringify(params.items);
  const requestSeq = useRef(0);

  useEffect(() => {
    if (params.items.length === 0) {
      // Sync state back to empty when the cart empties out — same accepted pattern as the
      // guest-cart hydration reset in cart-context.tsx.
      /* eslint-disable-next-line react-hooks/set-state-in-effect */
      setState({ totals: null, promo: null, loading: false, error: null });
      return;
    }

    const seq = ++requestSeq.current;
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, loading: true }));
      fetch("/api/cart/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: params.items,
          shippingIdr: params.shippingIdr ?? 0,
          ...(params.promoCode ? { promoCode: params.promoCode } : {}),
          ...(params.customerEmail ? { customerEmail: params.customerEmail } : {}),
        }),
      })
        .then(async (res) => {
          if (seq !== requestSeq.current) return;
          const data = await res.json();
          if (!res.ok) {
            setState({ totals: null, promo: null, loading: false, error: data.error ?? "QUOTE_FAILED" });
            return;
          }
          setState({ totals: data.totals, promo: data.promo ?? null, loading: false, error: null });
        })
        .catch(() => {
          if (seq !== requestSeq.current) return;
          setState({ totals: null, promo: null, loading: false, error: "NETWORK_ERROR" });
        });
    }, 250);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, params.shippingIdr, params.promoCode, params.customerEmail]);

  return state;
}
