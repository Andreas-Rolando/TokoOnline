import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, Prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  type: z.enum(["manual", "rule"]).optional(),
  ruleJson: z.record(z.string(), z.unknown()).nullable().optional(),
  position: z.number().int().optional(),
  /** Ganti seluruh keanggotaan produk collection ini, urutan array = urutan tampil. */
  productIds: z.array(z.number().int()).optional(),
});

export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("catalog");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const collectionId = Number(id);
  const { productIds, ...rest } = patchSchema.parse(await req.json());

  const before = await prisma.collection.findUniqueOrThrow({ where: { id: collectionId } });

  const collection = await prisma.$transaction(async (tx) => {
    const updated = await tx.collection.update({
      where: { id: collectionId },
      data: {
        ...rest,
        ruleJson: rest.ruleJson === null ? Prisma.JsonNull : (rest.ruleJson as Prisma.InputJsonValue | undefined),
      },
    });
    if (productIds) {
      await tx.collectionProduct.deleteMany({ where: { collectionId } });
      await tx.collectionProduct.createMany({
        data: productIds.map((productId, position) => ({ collectionId, productId, position })),
      });
    }
    return updated;
  });

  await logAdminAction({
    session,
    action: "collection.updated",
    entityType: "Collection",
    entityId: id,
    beforeJson: before,
    afterJson: collection,
  });
  return NextResponse.json({ collection });
});

export const DELETE = withErrorHandling(async (_req, ctx) => {
  const session = await requireModule("catalog");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;

  const before = await prisma.collection.findUniqueOrThrow({ where: { id: Number(id) } });
  await prisma.collection.delete({ where: { id: Number(id) } });

  await logAdminAction({
    session,
    action: "collection.deleted",
    entityType: "Collection",
    entityId: id,
    beforeJson: before,
  });
  return NextResponse.json({ ok: true });
});
