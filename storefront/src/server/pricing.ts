// Dipakai bersama oleh /api/cart/quote dan /api/checkout supaya harga yang dilihat pembeli
// di keranjang identik dengan yang benar-benar ditagih saat checkout.
import { prisma } from "@ndooo/db";
import { evaluatePromotion, type PromotionEvalResult, type TaxClass } from "@ndooo/core";
import type { Prisma } from "@ndooo/db";

export type PricedVariant = Prisma.VariantGetPayload<{
  include: {
    product: {
      select: { id: true; name: true; taxClass: true; categoryId: true; collectionLinks: true };
    };
  };
}>;

export async function loadVariantsForCart(variantIds: number[]): Promise<PricedVariant[]> {
  return prisma.variant.findMany({
    where: { id: { in: variantIds }, isActive: true },
    include: {
      product: { select: { id: true, name: true, taxClass: true, categoryId: true, collectionLinks: true } },
    },
  });
}

export function assertNoMixedCart(variants: PricedVariant[]) {
  const hasPreorder = variants.some((v) => v.isPreorder);
  const hasReady = variants.some((v) => !v.isPreorder);
  if (hasPreorder && hasReady) {
    throw new Error("MIXED_CART_NOT_ALLOWED");
  }
}

export type CartLineInput = { variantId: number; qty: number };

export function buildCheckoutLines(
  items: CartLineInput[],
  variants: PricedVariant[]
): {
  productId: number;
  variantId: number;
  sku: string;
  productName: string;
  variantLabel: string;
  unitPriceIdr: number;
  qty: number;
  isPreorder: boolean;
  taxClass: TaxClass;
}[] {
  return items.map((item) => {
    const v = variants.find((x) => x.id === item.variantId)!;
    return {
      productId: v.productId,
      variantId: v.id,
      sku: v.sku,
      productName: v.product.name,
      variantLabel: "",
      unitPriceIdr: v.priceIdr,
      qty: item.qty,
      isPreorder: v.isPreorder,
      taxClass: v.product.taxClass,
    };
  });
}

export async function resolvePromoForCart(input: {
  code: string;
  variants: PricedVariant[];
  lines: ReturnType<typeof buildCheckoutLines>;
  subtotalIdr: number;
  shippingIdr: number;
  customerEmail?: string;
}): Promise<{ promoId: number; result: PromotionEvalResult } | null> {
  const promo = await prisma.promotion.findUnique({ where: { code: input.code.toUpperCase() } });
  if (!promo) return null;

  const customer = input.customerEmail
    ? await prisma.customer.findUnique({ where: { email: input.customerEmail } })
    : null;
  const [totalRedemptions, customerRedemptions] = await Promise.all([
    prisma.promotionRedemption.count({ where: { promotionId: promo.id } }),
    customer
      ? prisma.promotionRedemption.count({ where: { promotionId: promo.id, customerId: customer.id } })
      : Promise.resolve(0),
  ]);

  const result = evaluatePromotion({
    promo: {
      id: promo.id,
      type: promo.type,
      value: promo.value,
      appliesTo: promo.appliesTo,
      appliesToIds: (promo.appliesToIdsJson as number[] | null) ?? [],
      minSubtotalIdr: promo.minSubtotalIdr,
      maxDiscountIdr: promo.maxDiscountIdr,
      maxShippingSubsidyIdr: promo.maxShippingSubsidyIdr,
      excludesPreorder: promo.excludesPreorder,
      startsAt: promo.startsAt,
      endsAt: promo.endsAt,
      usageLimitTotal: promo.usageLimitTotal,
      usageLimitPerCustomer: promo.usageLimitPerCustomer,
      isActive: promo.isActive,
    },
    lines: input.lines.map((l) => ({
      productId: l.productId,
      categoryId: input.variants.find((v) => v.id === l.variantId)!.product.categoryId,
      collectionIds: input.variants
        .find((v) => v.id === l.variantId)!
        .product.collectionLinks.map((c) => c.collectionId),
      unitPriceIdr: l.unitPriceIdr,
      qty: l.qty,
      isPreorder: l.isPreorder,
    })),
    subtotalIdr: input.subtotalIdr,
    shippingIdr: input.shippingIdr,
    totalRedemptions,
    customerRedemptions,
  });

  return { promoId: promo.id, result };
}
