import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, Prisma } from "@ndooo/db";
import { slugify } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("catalog");
  const collections = await prisma.collection.findMany({
    orderBy: [{ position: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ collections });
});

const createSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  type: z.enum(["manual", "rule"]).default("manual"),
  ruleJson: z.record(z.string(), z.unknown()).nullable().optional(),
  position: z.number().int().optional(),
});

export const POST = withErrorHandling(async (req) => {
  const session = await requireModule("catalog");
  const body = createSchema.parse(await req.json());
  const collection = await prisma.collection.create({
    data: {
      name: body.name,
      slug: body.slug ? slugify(body.slug) : slugify(body.name),
      type: body.type,
      ruleJson: body.ruleJson === null ? Prisma.JsonNull : (body.ruleJson as Prisma.InputJsonValue | undefined),
      position: body.position ?? 0,
    },
  });
  await logAdminAction({
    session,
    action: "collection.created",
    entityType: "Collection",
    entityId: collection.id,
    afterJson: collection,
  });
  return NextResponse.json({ collection }, { status: 201 });
});
