// PRD_1.md §8 & §14.A — pengaturan pajak, Owner only, aksi sensitif wajib audit log.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("tax");
  const settings = await prisma.storeSetting.findUnique({ where: { id: 1 }, select: { taxSettingsJson: true } });
  return NextResponse.json({ taxSettings: settings?.taxSettingsJson ?? null });
});

const patchSchema = z.object({
  is_pkp: z.boolean(),
  npwp: z.string().nullable().optional(),
  nominal_rate_percent: z.number().positive(),
  dpp_factor_numerator: z.number().positive(),
  dpp_factor_denominator: z.number().positive(),
  price_display_mode: z.enum(["inclusive", "exclusive"]),
  shipping_is_taxable: z.boolean(),
});

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("tax");
  const body = patchSchema.parse(await req.json());

  const before = await prisma.storeSetting.findUnique({ where: { id: 1 }, select: { taxSettingsJson: true } });
  const settings = await prisma.storeSetting.update({
    where: { id: 1 },
    data: { taxSettingsJson: body },
  });

  await logAdminAction({
    session,
    action: "tax_settings.updated",
    entityType: "StoreSetting",
    entityId: 1,
    beforeJson: before?.taxSettingsJson,
    afterJson: settings.taxSettingsJson,
  });
  return NextResponse.json({ taxSettings: settings.taxSettingsJson });
});
