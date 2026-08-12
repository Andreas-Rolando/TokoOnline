import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { getShippingProvider } from "@/server/providers";
import { withErrorHandling, jsonError } from "@/server/http";

const schema = z.object({
  destinationAreaId: z.string().default(""),
  destinationPostalCode: z.string().min(1),
  items: z.array(
    z.object({
      variantId: z.number().int(),
      qty: z.number().int().positive(),
    })
  ),
});

export const POST = withErrorHandling(async (req) => {
  const body = schema.parse(await req.json());

  const [settings, variants] = await Promise.all([
    prisma.storeSetting.findUnique({ where: { id: 1 } }),
    prisma.variant.findMany({ where: { id: { in: body.items.map((i) => i.variantId) }, isActive: true } }),
  ]);
  if (variants.length !== body.items.length) return jsonError(404, "SOME_VARIANTS_NOT_FOUND");

  const shippingSettings = settings?.shippingSettingsJson as
    | { origin_address?: { postal_code?: string } }
    | null;

  const items = body.items.map((i) => {
    const v = variants.find((x) => x.id === i.variantId)!;
    return {
      name: v.sku,
      value: v.priceIdr,
      weightGrams: v.weightGrams,
      quantity: i.qty,
      lengthCm: v.lengthCm,
      widthCm: v.widthCm,
      heightCm: v.heightCm,
    };
  });

  const provider = await getShippingProvider();
  const rates = await provider.getRates(
    { areaId: "", postalCode: shippingSettings?.origin_address?.postal_code ?? "12190" },
    { areaId: body.destinationAreaId, postalCode: body.destinationPostalCode },
    items
  );

  return NextResponse.json({ rates });
});
