// Kredensial aggregator kurir — PRD_1.md §9.3/§7.1.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

function mask(key: string | null) {
  if (!key) return null;
  return key.length <= 8 ? "••••••••" : `${key.slice(0, 4)}${"•".repeat(key.length - 8)}${key.slice(-4)}`;
}

export const GET = withErrorHandling(async () => {
  await requireModule("shipping");
  const [configs, storeSetting] = await Promise.all([
    prisma.shippingProviderConfig.findMany(),
    prisma.storeSetting.findUnique({ where: { id: 1 }, select: { shippingSettingsJson: true } }),
  ]);
  return NextResponse.json({
    configs: configs.map((c) => ({ ...c, apiKey: mask(c.apiKey) })),
    // { origin_address_json, handling_fee_idr, free_shipping_min_subtotal_idr } — PRD §7.1/§9.3, disimpan di StoreSetting.
    shippingSettings: storeSetting?.shippingSettingsJson ?? null,
  });
});

const patchSchema = z.object({
  provider: z.string().min(1),
  environment: z.enum(["sandbox", "production"]).optional(),
  apiKey: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("shipping");
  const body = patchSchema.parse(await req.json());

  const config = await prisma.shippingProviderConfig.upsert({
    where: { provider: body.provider },
    update: { environment: body.environment, apiKey: body.apiKey, isActive: body.isActive },
    create: {
      provider: body.provider,
      environment: body.environment ?? "sandbox",
      apiKey: body.apiKey,
      isActive: body.isActive ?? false,
    },
  });

  await logAdminAction({
    session,
    action: "shipping_provider.updated",
    entityType: "ShippingProviderConfig",
    entityId: config.id,
    afterJson: { ...config, apiKey: mask(config.apiKey) },
  });
  return NextResponse.json({ config: { ...config, apiKey: mask(config.apiKey) } });
});

// Alamat asal, biaya penanganan & ambang gratis ongkir — field ini disimpan di
// StoreSetting.shippingSettingsJson (bukan ShippingProviderConfig, yang khusus kredensial
// Biteship), tapi digerbang lewat modul "shipping" (Owner+Manager) supaya konsisten dengan
// akses halaman Pengiriman, bukan "settings" (Owner-only).
const shippingSettingsSchema = z.object({
  originAddress: z
    .object({
      label: z.string().nullable().optional(),
      address: z.string().nullable().optional(),
      city: z.string().nullable().optional(),
      postalCode: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  handlingFeeIdr: z.number().int().nonnegative().nullable().optional(),
  freeShippingMinSubtotalIdr: z.number().int().nonnegative().nullable().optional(),
});

export const PUT = withErrorHandling(async (req) => {
  const session = await requireModule("shipping");
  const body = shippingSettingsSchema.parse(await req.json());

  const shippingSettingsJson = {
    origin_address_json: body.originAddress ?? null,
    handling_fee_idr: body.handlingFeeIdr ?? null,
    free_shipping_min_subtotal_idr: body.freeShippingMinSubtotalIdr ?? null,
  };

  const before = await prisma.storeSetting.findUnique({ where: { id: 1 }, select: { shippingSettingsJson: true } });
  const settings = await prisma.storeSetting.update({
    where: { id: 1 },
    data: { shippingSettingsJson },
  });

  await logAdminAction({
    session,
    action: "shipping_settings.updated",
    entityType: "StoreSetting",
    entityId: 1,
    beforeJson: before?.shippingSettingsJson,
    afterJson: settings.shippingSettingsJson,
  });
  return NextResponse.json({ shippingSettings: settings.shippingSettingsJson });
});
