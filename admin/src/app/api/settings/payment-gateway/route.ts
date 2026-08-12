// Kredensial gateway pembayaran — PRD_1.md §7.1/§7.2, Owner only.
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
  await requireModule("payment");
  const configs = await prisma.paymentGatewayConfig.findMany();
  return NextResponse.json({
    configs: configs.map((c) => ({ ...c, serverKey: mask(c.serverKey), clientKey: mask(c.clientKey) })),
  });
});

const patchSchema = z.object({
  provider: z.string().min(1),
  environment: z.enum(["sandbox", "production"]).optional(),
  serverKey: z.string().nullable().optional(),
  clientKey: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  activeMethodsJson: z.array(z.string()).optional(),
});

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("payment");
  const body = patchSchema.parse(await req.json());

  const config = await prisma.paymentGatewayConfig.upsert({
    where: { provider: body.provider },
    update: {
      environment: body.environment,
      serverKey: body.serverKey,
      clientKey: body.clientKey,
      isActive: body.isActive,
      activeMethodsJson: body.activeMethodsJson,
    },
    create: {
      provider: body.provider,
      environment: body.environment ?? "sandbox",
      serverKey: body.serverKey,
      clientKey: body.clientKey,
      isActive: body.isActive ?? false,
      activeMethodsJson: body.activeMethodsJson,
    },
  });

  await logAdminAction({
    session,
    action: "payment_gateway.updated",
    entityType: "PaymentGatewayConfig",
    entityId: config.id,
    afterJson: { ...config, serverKey: mask(config.serverKey), clientKey: mask(config.clientKey) },
  });
  return NextResponse.json({ config: { ...config, serverKey: mask(config.serverKey), clientKey: mask(config.clientKey) } });
});
