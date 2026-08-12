// Rakit total order — PRD_1.md §8.3, menggabungkan promo.ts + tax.ts.
// Urutan wajib: subtotal → diskon → dasar_kena_pajak → pajak per baris → + ongkir = grand_total.

import { calcOrderTax, type TaxSettings, type TaxClass } from "./tax";
import type { PromotionEvalResult } from "./promo";

export type CheckoutLine = {
  productId: number;
  variantId: number;
  sku: string;
  productName: string;
  variantLabel: string;
  unitPriceIdr: number;
  qty: number;
  isPreorder: boolean;
  taxClass: TaxClass;
};

export type CheckoutTotalsInput = {
  lines: CheckoutLine[];
  shippingIdr: number;
  taxSettings: TaxSettings;
  promo?: PromotionEvalResult;
};

export type CheckoutLineTotal = CheckoutLine & {
  lineSubtotalIdr: number;
  lineDiscountIdr: number;
  lineTaxIdr: number;
  lineTotalIdr: number;
};

export type CheckoutTotals = {
  lines: CheckoutLineTotal[];
  subtotalIdr: number;
  discountIdr: number;
  taxIdr: number;
  shippingIdr: number;
  shippingSubsidyIdr: number;
  grandTotalIdr: number;
};

export function computeCheckoutTotals(input: CheckoutTotalsInput): CheckoutTotals {
  const subtotalIdr = input.lines.reduce((sum, l) => sum + l.unitPriceIdr * l.qty, 0);

  const promoDiscountIdr = input.promo?.eligible ? input.promo.discountIdr : 0;
  const shippingSubsidyIdr = input.promo?.eligible ? input.promo.shippingSubsidyIdr : 0;
  const eligibleIndices = new Set(
    input.promo?.eligible ? input.promo.eligibleLineIndices : []
  );
  const eligibleSubtotalIdr = input.lines.reduce(
    (sum, l, idx) => (eligibleIndices.has(idx) ? sum + l.unitPriceIdr * l.qty : sum),
    0
  );

  // Diskon didistribusikan proporsional ke baris yang eligible saja.
  let discountAllocated = 0;
  const lineSubtotals = input.lines.map((line, idx) => {
    const lineSubtotalIdr = line.unitPriceIdr * line.qty;
    if (!eligibleIndices.has(idx) || eligibleSubtotalIdr === 0) {
      return { lineSubtotalIdr, lineDiscountIdr: 0 };
    }
    const isLast = idx === Math.max(...Array.from(eligibleIndices));
    const lineDiscountIdr = isLast
      ? promoDiscountIdr - discountAllocated
      : Math.round((lineSubtotalIdr / eligibleSubtotalIdr) * promoDiscountIdr);
    discountAllocated += lineDiscountIdr;
    return { lineSubtotalIdr, lineDiscountIdr };
  });

  const taxResult = calcOrderTax({
    lines: input.lines.map((line, idx) => ({
      taxableAmountIdr: lineSubtotals[idx].lineSubtotalIdr - lineSubtotals[idx].lineDiscountIdr,
      taxClass: line.taxClass,
    })),
    shippingIdr: Math.max(0, input.shippingIdr - shippingSubsidyIdr),
    settings: input.taxSettings,
  });

  const lines: CheckoutLineTotal[] = input.lines.map((line, idx) => ({
    ...line,
    lineSubtotalIdr: lineSubtotals[idx].lineSubtotalIdr,
    lineDiscountIdr: lineSubtotals[idx].lineDiscountIdr,
    lineTaxIdr: taxResult.lineResults[idx].ppnIdr,
    lineTotalIdr: lineSubtotals[idx].lineSubtotalIdr - lineSubtotals[idx].lineDiscountIdr,
  }));

  const discountIdr = lineSubtotals.reduce((sum, l) => sum + l.lineDiscountIdr, 0);
  const taxIdr = taxResult.totalPpnIdr + taxResult.shippingPpnIdr;
  const shippingIdrFinal = Math.max(0, input.shippingIdr - shippingSubsidyIdr);
  const dasarKenaPajakIdr = subtotalIdr - discountIdr;
  const grandTotalIdr = dasarKenaPajakIdr + shippingIdrFinal;

  return {
    lines,
    subtotalIdr,
    discountIdr,
    taxIdr,
    shippingIdr: shippingIdrFinal,
    shippingSubsidyIdr,
    grandTotalIdr,
  };
}
