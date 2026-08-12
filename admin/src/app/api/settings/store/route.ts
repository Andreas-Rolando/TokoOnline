import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, Prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("settings");
  const settings = await prisma.storeSetting.findUnique({ where: { id: 1 } });
  return NextResponse.json({ settings });
});

const patchSchema = z.object({
  storeName: z.string().min(1).optional(),
  logoKey: z.string().nullable().optional(),
  faviconKey: z.string().nullable().optional(),
  contactEmail: z.string().email().nullable().optional(),
  contactPhone: z.string().nullable().optional(),
  whatsapp: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  socialLinksJson: z.record(z.string(), z.unknown()).nullable().optional(),
  policiesJson: z.record(z.string(), z.unknown()).nullable().optional(),
});

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("settings");
  const body = patchSchema.parse(await req.json());

  const before = await prisma.storeSetting.findUnique({ where: { id: 1 } });
  const settings = await prisma.storeSetting.update({
    where: { id: 1 },
    data: {
      ...body,
      socialLinksJson:
        body.socialLinksJson === null ? Prisma.JsonNull : (body.socialLinksJson as Prisma.InputJsonValue | undefined),
      policiesJson:
        body.policiesJson === null ? Prisma.JsonNull : (body.policiesJson as Prisma.InputJsonValue | undefined),
    },
  });

  await logAdminAction({
    session,
    action: "store_settings.updated",
    entityType: "StoreSetting",
    entityId: 1,
    beforeJson: before,
    afterJson: settings,
  });
  return NextResponse.json({ settings });
});
