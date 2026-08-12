import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("shipping");
  const couriers = await prisma.shippingCourier.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ couriers });
});

const patchSchema = z.object({
  courierCode: z.string().min(1),
  isActive: z.boolean(),
});

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("shipping");
  const body = patchSchema.parse(await req.json());

  const courier = await prisma.shippingCourier.update({
    where: { courierCode: body.courierCode },
    data: { isActive: body.isActive },
  });

  await logAdminAction({
    session,
    action: "shipping_courier.updated",
    entityType: "ShippingCourier",
    entityId: courier.id,
    afterJson: courier,
  });
  return NextResponse.json({ courier });
});
