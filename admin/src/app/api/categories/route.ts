import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { slugify } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("catalog");
  const categories = await prisma.category.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true, children: true } } },
  });
  return NextResponse.json({ categories });
});

const createSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  parentId: z.number().int().nullable().optional(),
  position: z.number().int().optional(),
});

export const POST = withErrorHandling(async (req) => {
  const session = await requireModule("catalog");
  const body = createSchema.parse(await req.json());
  const category = await prisma.category.create({
    data: {
      name: body.name,
      slug: body.slug ? slugify(body.slug) : slugify(body.name),
      parentId: body.parentId ?? null,
      position: body.position ?? 0,
    },
  });
  await logAdminAction({
    session,
    action: "category.created",
    entityType: "Category",
    entityId: category.id,
    afterJson: category,
  });
  return NextResponse.json({ category }, { status: 201 });
});
