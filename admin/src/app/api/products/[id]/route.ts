import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (_req, ctx) => {
  await requireModule("products");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const product = await prisma.product.findUnique({
    where: { id: Number(id) },
    include: {
      category: true,
      options: { include: { values: true }, orderBy: { position: "asc" } },
      variants: { include: { optionValues: { include: { optionValue: true } } }, orderBy: { id: "asc" } },
      images: { orderBy: { position: "asc" } },
      collectionLinks: { include: { collection: true } },
    },
  });
  if (!product) return jsonError(404, "NOT_FOUND");
  return NextResponse.json({ product });
});

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  descriptionHtml: z.string().nullable().optional(),
  categoryId: z.number().int().nullable().optional(),
  status: z.enum(["draft", "active", "archived"]).optional(),
  taxClass: z.enum(["standard", "luxury", "exempt"]).optional(),
  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
});

export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("products");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = patchSchema.parse(await req.json());

  const before = await prisma.product.findUniqueOrThrow({ where: { id: Number(id) } });
  const product = await prisma.product.update({ where: { id: Number(id) }, data: body });

  await logAdminAction({
    session,
    action: "product.updated",
    entityType: "Product",
    entityId: id,
    beforeJson: before,
    afterJson: product,
  });
  return NextResponse.json({ product });
});

// §15.5 — produk yang pernah muncul di order tidak boleh dihapus permanen, hanya diarsipkan.
export const DELETE = withErrorHandling(async (_req, ctx) => {
  const session = await requireModule("products");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const productId = Number(id);

  const hasOrderHistory = await prisma.orderItem.findFirst({
    where: { variant: { productId } },
    select: { id: true },
  });

  if (hasOrderHistory) {
    const product = await prisma.product.update({ where: { id: productId }, data: { status: "archived" } });
    await logAdminAction({
      session,
      action: "product.archived",
      entityType: "Product",
      entityId: id,
      afterJson: product,
    });
    return NextResponse.json({ product, archived: true });
  }

  const before = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
  await prisma.product.delete({ where: { id: productId } });
  await logAdminAction({
    session,
    action: "product.deleted",
    entityType: "Product",
    entityId: id,
    beforeJson: before,
  });
  return NextResponse.json({ ok: true, archived: false });
});
