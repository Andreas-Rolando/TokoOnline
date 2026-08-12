// Hitung total keranjang tanpa membuat order — dipakai halaman cart & checkout untuk preview.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { computeCheckoutTotals, type TaxSettings } from "@ndooo/core";
import { loadVariantsForCart, assertNoMixedCart, buildCheckoutLines, resolvePromoForCart } from "@/server/pricing";
import { withErrorHandling, jsonError } from "@/server/http";

const schema = z.object({
  items: z.array(z.object({ variantId: z.number().int(), qty: z.number().int().positive() })).min(1),
  shippingIdr: z.number().int().nonnegative().default(0),
  promoCode: z.string().optional(),
  customerEmail: z.string().email().optional(),
});

export const POST = withErrorHandling(async (req) => {
  const body = schema.parse(await req.json());

  const variants = await loadVariantsForCart(body.items.map((i) => i.variantId));
  if (variants.length !== body.items.length) return jsonError(404, "SOME_VARIANTS_NOT_FOUND");

  try {
    assertNoMixedCart(variants);
  } catch {
    return jsonError(409, "MIXED_CART_NOT_ALLOWED");
  }

  const settings = await prisma.storeSetting.findUniqueOrThrow({ where: { id: 1 } });
  const taxSettings = settings.taxSettingsJson as unknown as TaxSettings;
  const lines = buildCheckoutLines(body.items, variants);
  const subtotalIdr = lines.reduce((s, l) => s + l.unitPriceIdr * l.qty, 0);

  let promo = undefined;
  let promoInfo = null;
  if (body.promoCode) {
    const resolved = await resolvePromoForCart({
      code: body.promoCode,
      variants,
      lines,
      subtotalIdr,
      shippingIdr: body.shippingIdr,
      customerEmail: body.customerEmail,
    });
    if (!resolved) return jsonError(404, "PROMO_NOT_FOUND");
    promo = resolved.result;
    promoInfo = promo.eligible
      ? { code: body.promoCode, discountIdr: promo.discountIdr, shippingSubsidyIdr: promo.shippingSubsidyIdr }
      : { code: body.promoCode, error: promo.reason };
  }

  const totals = computeCheckoutTotals({ lines, shippingIdr: body.shippingIdr, taxSettings, promo });
  return NextResponse.json({ totals, promo: promoInfo });
});
