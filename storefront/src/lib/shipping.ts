// PRD §9.2 — gratis ongkir harus berbatas (max_shipping_subsidy_idr).
export type ShippingMethodDef = {
  id: string;
  name: string;
  eta: string;
  cost: number;
};

export const SHIPPING_METHODS: ShippingMethodDef[] = [
  { id: "reg", name: "JNE REG", eta: "3–4 hari kerja", cost: 22000 },
  { id: "yes", name: "JNE YES", eta: "1–2 hari kerja", cost: 35000 },
];

export const SHIPPING_SUBSIDY_CAP = 20000;
export const SHIPPING_SUBSIDY_MIN_SUBTOTAL = 200000;

export function isEligibleForSubsidy(dasarKenaPajak: number): boolean {
  return dasarKenaPajak >= SHIPPING_SUBSIDY_MIN_SUBTOTAL;
}

export function subsidizedCost(cost: number, eligible: boolean): number {
  return eligible ? Math.max(0, cost - SHIPPING_SUBSIDY_CAP) : cost;
}

export type PaymentMethodDef = {
  id: string;
  name: string;
  note: string;
};

// PRD §3.2 — durasi reservasi mengikuti kedaluwarsa pembayaran per metode.
export const PAYMENT_METHODS: PaymentMethodDef[] = [
  { id: "qris", name: "QRIS", note: "Bayar dalam 15 menit" },
  { id: "va_bca", name: "Virtual Account BCA", note: "Bayar dalam 6 jam" },
  { id: "gopay", name: "GoPay", note: "Bayar dalam 15 menit" },
  { id: "cc", name: "Kartu Kredit", note: "Diproses langsung" },
];
