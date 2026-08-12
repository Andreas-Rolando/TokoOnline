import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  parentId: z.number().int().nullable().optional(),
  position: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("catalog");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = patchSchema.parse(await req.json());

  const before = await prisma.category.findUniqueOrThrow({ where: { id: Number(id) } });
  const category = await prisma.category.update({ where: { id: Number(id) }, data: body });

  await logAdminAction({
    session,
    action: "category.updated",
    entityType: "Category",
    entityId: id,
    beforeJson: before,
    afterJson: category,
  });
  return NextResponse.json({ category });
});

export const DELETE = withErrorHandling(async (_req, ctx) => {
  const session = await requireModule("catalog");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;

  const before = await prisma.category.findUniqueOrThrow({ where: { id: Number(id) } });
  await prisma.category.delete({ where: { id: Number(id) } });

  await logAdminAction({
    session,
    action: "category.deleted",
    entityType: "Category",
    entityId: id,
    beforeJson: before,
  });
  return NextResponse.json({ ok: true });
});
