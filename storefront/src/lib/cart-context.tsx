"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartItem, CartItemMeta } from "./types";

const STORAGE_KEY = "ndooo_cart_v2";

type AddResult = { ok: boolean; blockedByMixing?: boolean };

type CartContextValue = {
  items: CartItem[];
  hydrated: boolean;
  count: number;
  hasPreorderItem: boolean;
  hasReadyItem: boolean;
  warning: boolean;
  dismissWarning: () => void;
  addItem: (variantId: number, qty: number, meta: CartItemMeta) => AddResult;
  removeItem: (variantId: number) => void;
  incItem: (variantId: number) => void;
  decItem: (variantId: number) => void;
  clearCart: () => void;
  promoCode: string | null;
  promoDiscountIdr: number;
  promoError: string;
  promoChecking: boolean;
  applyPromo: (code: string) => Promise<void>;
  removePromo: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [warning, setWarning] = useState(false);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [promoDiscountIdr, setPromoDiscountIdr] = useState(0);
  const [promoError, setPromoError] = useState("");
  const [promoChecking, setPromoChecking] = useState(false);

  // One-time hydration from localStorage after mount — deliberately deferred out of the
  // initial render so server and first client paint match (guest cart per PRD §5.1); the
  // alternative (lazy useState initializer) would read `window` during SSR and desync.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      setItems(raw ? (JSON.parse(raw) as CartItem[]) : []);
    } catch {
      setItems([]);
    }
    setHydrated(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const addItem = useCallback(
    (variantId: number, qty: number, meta: CartItemMeta): AddResult => {
      const cartHasPreorder = items.some((ci) => ci.isPreorder);
      const cartHasReady = items.some((ci) => !ci.isPreorder);
      // PRD §10.2 Opsi A — blokir pencampuran ready-stock & pre-order dalam satu order.
      // The real guard is the 409 MIXED_CART_NOT_ALLOWED from /api/cart/quote & /api/checkout;
      // this client-side check just gives instant feedback before that round trip.
      if (meta.isPreorder && cartHasReady) {
        setWarning(true);
        return { ok: false, blockedByMixing: true };
      }
      if (!meta.isPreorder && cartHasPreorder) {
        setWarning(true);
        return { ok: false, blockedByMixing: true };
      }

      setItems((cur) => {
        const existingIdx = cur.findIndex((ci) => ci.variantId === variantId);
        if (existingIdx >= 0) {
          return cur.map((ci, i) => (i === existingIdx ? { ...ci, qty: ci.qty + qty } : ci));
        }
        return [...cur, { variantId, qty, ...meta }];
      });
      setWarning(false);
      return { ok: true };
    },
    [items]
  );

  const removeItem = useCallback((variantId: number) => {
    setItems((cur) => cur.filter((ci) => ci.variantId !== variantId));
  }, []);

  const incItem = useCallback((variantId: number) => {
    setItems((cur) => cur.map((ci) => (ci.variantId === variantId ? { ...ci, qty: ci.qty + 1 } : ci)));
  }, []);

  const decItem = useCallback((variantId: number) => {
    setItems((cur) =>
      cur.map((ci) => (ci.variantId === variantId && ci.qty > 1 ? { ...ci, qty: ci.qty - 1 } : ci))
    );
  }, []);

  const removePromo = useCallback(() => {
    setPromoCode(null);
    setPromoDiscountIdr(0);
    setPromoError("");
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setWarning(false);
    removePromo();
  }, [removePromo]);

  const dismissWarning = useCallback(() => setWarning(false), []);

  // Promo codes validate against the real Promotion table via the same endpoint used for
  // pricing (PRD §3.5) — there's no more a hardcoded VALID_PROMOS table.
  const applyPromo = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return;
      setPromoChecking(true);
      try {
        const res = await fetch("/api/cart/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: items.map((ci) => ({ variantId: ci.variantId, qty: ci.qty })),
            promoCode: code,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setPromoCode(null);
          setPromoDiscountIdr(0);
          setPromoError(data.error === "PROMO_NOT_FOUND" ? "Kode tidak ditemukan." : data.error ?? "Gagal memeriksa promo.");
          return;
        }
        if (data.promo && "discountIdr" in data.promo) {
          setPromoCode(code);
          setPromoDiscountIdr(data.promo.discountIdr as number);
          setPromoError("");
        } else {
          setPromoCode(null);
          setPromoDiscountIdr(0);
          setPromoError(data.promo?.error ?? "Kode tidak valid atau sudah kedaluwarsa.");
        }
      } catch {
        setPromoCode(null);
        setPromoDiscountIdr(0);
        setPromoError("Gagal memeriksa promo. Coba lagi.");
      } finally {
        setPromoChecking(false);
      }
    },
    [items]
  );

  const count = useMemo(() => items.reduce((sum, ci) => sum + ci.qty, 0), [items]);
  const hasPreorderItem = useMemo(() => items.some((ci) => ci.isPreorder), [items]);
  const hasReadyItem = useMemo(() => items.some((ci) => !ci.isPreorder), [items]);

  const value: CartContextValue = {
    items,
    hydrated,
    count,
    hasPreorderItem,
    hasReadyItem,
    warning,
    dismissWarning,
    addItem,
    removeItem,
    incItem,
    decItem,
    clearCart,
    promoCode,
    promoDiscountIdr,
    promoError,
    promoChecking,
    applyPromo,
    removePromo,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
