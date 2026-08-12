// Promo engine — PRD_1.md §3.5. Fungsi murni: caller yang query DB untuk redemption count.

export type PromotionType = "percentage" | "fixed_amount" | "free_shipping";
export type PromotionAppliesTo = "all" | "category" | "product" | "collection";

export type PromotionRule = {
  id: number;
  type: PromotionType;
  value: number;
  appliesTo: PromotionAppliesTo;
  appliesToIds: number[];
  minSubtotalIdr: number | null;
  maxDiscountIdr: number | null;
  maxShippingSubsidyIdr: number | null;
  excludesPreorder: boolean;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimitTotal: number | null;
  usageLimitPerCustomer: number | null;
  isActive: boolean;
};

export type PromoCartLine = {
  productId: number;
  categoryId: number | null;
  collectionIds: number[];
  unitPriceIdr: number;
  qty: number;
  isPreorder: boolean;
};

export type EvaluatePromotionInput = {
  promo: PromotionRule;
  lines: PromoCartLine[];
  subtotalIdr: number;
  shippingIdr: number;
  totalRedemptions: number;
  customerRedemptions: number;
  now?: Date;
};

export type PromotionEvalResult =
  | { eligible: true; discountIdr: number; shippingSubsidyIdr: number; eligibleLineIndices: number[] }
  | { eligible: false; reason: string };

function lineIsEligible(line: PromoCartLine, promo: PromotionRule): boolean {
  if (promo.appliesTo === "all") return true;
  if (promo.appliesTo === "product") return promo.appliesToIds.includes(line.productId);
  if (promo.appliesTo === "category")
    return line.categoryId !== null && promo.appliesToIds.includes(line.categoryId);
  if (promo.appliesTo === "collection")
    return line.collectionIds.some((id) => promo.appliesToIds.includes(id));
  return false;
}

export function evaluatePromotion(input: EvaluatePromotionInput): PromotionEvalResult {
  const { promo } = input;
  const now = input.now ?? new Date();

  if (!promo.isActive) return { eligible: false, reason: "PROMO_INACTIVE" };
  if (promo.startsAt && now < promo.startsAt) return { eligible: false, reason: "PROMO_NOT_STARTED" };
  if (promo.endsAt && now > promo.endsAt) return { eligible: false, reason: "PROMO_ENDED" };
  if (promo.minSubtotalIdr !== null && input.subtotalIdr < promo.minSubtotalIdr)
    return { eligible: false, reason: "MIN_SUBTOTAL_NOT_MET" };
  if (promo.usageLimitTotal !== null && input.totalRedemptions >= promo.usageLimitTotal)
    return { eligible: false, reason: "USAGE_LIMIT_TOTAL_REACHED" };
  if (promo.usageLimitPerCustomer !== null && input.customerRedemptions >= promo.usageLimitPerCustomer)
    return { eligible: false, reason: "USAGE_LIMIT_PER_CUSTOMER_REACHED" };

  const eligibleLineIndices = input.lines.reduce<number[]>((acc, line, idx) => {
    if (promo.excludesPreorder && line.isPreorder) return acc;
    if (lineIsEligible(line, promo)) acc.push(idx);
    return acc;
  }, []);

  if (eligibleLineIndices.length === 0) return { eligible: false, reason: "NO_ELIGIBLE_ITEMS" };

  const eligibleSubtotalIdr = eligibleLineIndices.reduce(
    (sum, idx) => sum + input.lines[idx].unitPriceIdr * input.lines[idx].qty,
    0
  );

  if (promo.type === "percentage") {
    const raw = Math.round((eligibleSubtotalIdr * promo.value) / 100);
    const discountIdr = promo.maxDiscountIdr !== null ? Math.min(raw, promo.maxDiscountIdr) : raw;
    return { eligible: true, discountIdr, shippingSubsidyIdr: 0, eligibleLineIndices };
  }

  if (promo.type === "fixed_amount") {
    return {
      eligible: true,
      discountIdr: Math.min(promo.value, eligibleSubtotalIdr),
      shippingSubsidyIdr: 0,
      eligibleLineIndices,
    };
  }

  // free_shipping
  const cap = promo.maxShippingSubsidyIdr ?? 0;
  return {
    eligible: true,
    discountIdr: 0,
    shippingSubsidyIdr: Math.min(input.shippingIdr, cap),
    eligibleLineIndices,
  };
}
