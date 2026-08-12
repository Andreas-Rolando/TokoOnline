// Alamat → ongkir → bayar → konfirmasi (PRD_1.md §5.1). Guest checkout, tanpa login.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import {
  computeCheckoutTotals,
  reserveStock,
  releaseReservationsByCart,
  nextOrderNumber,
  ORDER_NUMBER_MAX_RETRIES,
  paymentMethodGroup,
  DEFAULT_RESERVATION_TTL_MS,
  type TaxSettings,
} from "@ndooo/core";
import { loadVariantsForCart, assertNoMixedCart, buildCheckoutLines, resolvePromoForCart } from "@/server/pricing";
import { getPaymentProvider } from "@/server/providers";
import { withErrorHandling, jsonError } from "@/server/http";

const schema = z.object({
  email: z.string().email(),
  phone: z.string().min(6),
  customerName: z.string().min(1),
  items: z.array(z.object({ variantId: z.number().int(), qty: z.number().int().positive() })).min(1),
  shippingAddress: z.object({
    recipientName: z.string().min(1),
    phone: z.string().min(6),
    province: z.string().min(1),
    city: z.string().min(1),
    district: z.string().min(1),
    postalCode: z.string().min(1),
    addressLine: z.string().min(1),
  }),
  shippingMethod: z.object({
    courierCode: z.string().min(1),
    serviceCode: z.string().min(1),
    serviceName: z.string().min(1),
    costIdr: z.number().int().nonnegative(),
  }),
  paymentMethod: z.string().min(1),
  promoCode: z.string().optional(),
  agreedPreorderTerms: z.boolean().optional(),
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

  const isPreorderOrder = variants.some((v) => v.isPreorder);
  // §10.2 — checkout wajib mewajibkan centang persetujuan untuk item PO.
  if (isPreorderOrder && !body.agreedPreorderTerms) {
    return jsonError(400, "PREORDER_CONSENT_REQUIRED");
  }

  const location = await prisma.location.findFirstOrThrow({ where: { isDefault: true } });
  const settings = await prisma.storeSetting.findUniqueOrThrow({ where: { id: 1 } });
  const taxSettings = settings.taxSettingsJson as unknown as TaxSettings;

  const lines = buildCheckoutLines(body.items, variants);
  const subtotalIdr = lines.reduce((s, l) => s + l.unitPriceIdr * l.qty, 0);

  let promo = undefined;
  if (body.promoCode) {
    const resolved = await resolvePromoForCart({
      code: body.promoCode,
      variants,
      lines,
      subtotalIdr,
      shippingIdr: body.shippingMethod.costIdr,
      customerEmail: body.email,
    });
    if (resolved) promo = resolved.result;
  }

  const totals = computeCheckoutTotals({
    lines,
    shippingIdr: body.shippingMethod.costIdr,
    taxSettings,
    promo,
  });

  // §3.2 — TTL reservasi wajib sama persis dengan kedaluwarsa pembayaran yang dikirim ke gateway.
  const ttlMs = DEFAULT_RESERVATION_TTL_MS[paymentMethodGroup(body.paymentMethod)];
  const cartId = crypto.randomUUID();

  // Reservasi stok dulu (§3.2) — kalau ada yang gagal, lepas semua reservasi yang sudah dibuat di percobaan ini.
  try {
    for (const line of lines) {
      const variant = variants.find((v) => v.id === line.variantId)!;
      await reserveStock(prisma, {
        variantId: line.variantId,
        locationId: location.id,
        qty: line.qty,
        cartId,
        ttlMs,
        isPreorder: variant.isPreorder,
      });
    }
  } catch (err) {
    await releaseReservationsByCart(prisma, cartId);
    throw err;
  }

  const customer = await prisma.customer.upsert({
    where: { email: body.email },
    update: { phone: body.phone },
    create: { email: body.email, phone: body.phone },
  });

  let order;
  let lastError: unknown;
  for (let attempt = 0; attempt < ORDER_NUMBER_MAX_RETRIES; attempt++) {
    try {
      const orderNumber = await nextOrderNumber(prisma);
      order = await prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            orderNumber,
            customerId: customer.id,
            email: body.email,
            phone: body.phone,
            status: "pending_payment",
            fulfillmentType: isPreorderOrder ? "preorder" : "ready",
            subtotalIdr: totals.subtotalIdr,
            discountIdr: totals.discountIdr,
            shippingIdr: totals.shippingIdr,
            taxIdr: totals.taxIdr,
            grandTotalIdr: totals.grandTotalIdr,
            taxConfigJson: taxSettings,
            shippingAddressJson: body.shippingAddress,
            preorderEtaDate: isPreorderOrder
              ? (variants.find((v) => v.isPreorder)?.preorderEtaDate ?? null)
              : null,
            items: {
              create: totals.lines.map((l) => ({
                variantId: l.variantId,
                locationId: location.id,
                productName: l.productName,
                variantLabel: l.variantLabel,
                sku: l.sku,
                taxClass: l.taxClass,
                unitPriceIdr: l.unitPriceIdr,
                qty: l.qty,
                lineTotalIdr: l.lineTotalIdr,
                lineDiscountIdr: l.lineDiscountIdr,
                lineTaxIdr: l.lineTaxIdr,
                isPreorder: l.isPreorder,
              })),
            },
          },
          include: { items: true },
        });

        await tx.stockReservation.updateMany({ where: { cartId }, data: { orderId: created.id } });

        if (promo?.eligible && body.promoCode) {
          const promoRow = await tx.promotion.findUnique({ where: { code: body.promoCode.toUpperCase() } });
          if (promoRow) {
            await tx.promotionRedemption.create({
              data: {
                promotionId: promoRow.id,
                orderId: created.id,
                customerId: customer.id,
                discountIdr: totals.discountIdr,
              },
            });
          }
        }

        return created;
      });
      break;
    } catch (err) {
      lastError = err;
      const isUniqueViolation =
        err instanceof Error && "code" in err && (err as { code?: string }).code === "P2002";
      if (!isUniqueViolation) throw err;
    }
  }
  if (!order) {
    await releaseReservationsByCart(prisma, cartId);
    throw lastError instanceof Error ? lastError : new Error("ORDER_NUMBER_CONFLICT");
  }

  const provider = await getPaymentProvider();
  const transaction = await provider.createTransaction({
    orderId: order.id,
    orderNumber: order.orderNumber,
    grandTotalIdr: order.grandTotalIdr,
    customerEmail: body.email,
    customerName: body.customerName,
    customerPhone: body.phone,
    expirySeconds: Math.floor(ttlMs / 1000),
    items: order.items.map((i) => ({ id: i.sku, name: i.productName, price: i.unitPriceIdr, quantity: i.qty })),
  });

  await prisma.payment.create({
    data: {
      orderId: order.id,
      gateway: provider.name,
      gatewayReference: transaction.gatewayReference,
      method: body.paymentMethod,
      amountIdr: order.grandTotalIdr,
      status: "pending",
      rawPayloadJson: transaction.raw as object,
    },
  });

  return NextResponse.json(
    {
      order: { id: order.id, orderNumber: order.orderNumber, grandTotalIdr: order.grandTotalIdr },
      payment: { redirectUrl: transaction.redirectUrl, token: transaction.token },
    },
    { status: 201 }
  );
});
