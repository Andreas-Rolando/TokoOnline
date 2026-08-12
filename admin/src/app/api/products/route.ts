import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { slugify } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async (req) => {
  await requireModule("products");
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const categoryId = url.searchParams.get("categoryId");
  const q = url.searchParams.get("q");
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
  const pageSize = Math.min(100, Number(url.searchParams.get("pageSize") ?? "20"));

  const where = {
    ...(status ? { status: status as "draft" | "active" | "archived" } : {}),
    ...(categoryId ? { categoryId: Number(categoryId) } : {}),
    ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: true,
        variants: { select: { id: true, sku: true, priceIdr: true, stockOnHand: true, isActive: true } },
        images: { take: 1, orderBy: { position: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.product.count({ where }),
  ]);

  return NextResponse.json({ products, total, page, pageSize });
});

const variantInputSchema = z.object({
  sku: z.string().min(1),
  priceIdr: z.number().int().positive(),
  compareAtPriceIdr: z.number().int().positive().nullable().optional(),
  costIdr: z.number().int().positive().nullable().optional(),
  weightGrams: z.number().int().positive(),
  lengthCm: z.number().int().positive(),
  widthCm: z.number().int().positive(),
  heightCm: z.number().int().positive(),
  barcode: z.string().nullable().optional(),
  isPreorder: z.boolean().default(false),
  preorderEtaDate: z.string().datetime().nullable().optional(),
  preorderQuota: z.number().int().positive().nullable().optional(),
  isDefault: z.boolean().default(false),
  optionValues: z.array(z.string()).default([]),
});

const createSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).optional(),
  descriptionHtml: z.string().optional(),
  categoryId: z.number().int().nullable().optional(),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  taxClass: z.enum(["standard", "luxury", "exempt"]).default("standard"),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  options: z.array(z.object({ name: z.string().min(1), values: z.array(z.string().min(1)) })).default([]),
  variants: z.array(variantInputSchema).min(1),
});

export const POST = withErrorHandling(async (req) => {
  const session = await requireModule("products");
  const body = createSchema.parse(await req.json());

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: body.name,
        slug: body.slug ? slugify(body.slug) : slugify(body.name),
        descriptionHtml: body.descriptionHtml,
        categoryId: body.categoryId ?? null,
        status: body.status,
        taxClass: body.taxClass,
        seoTitle: body.seoTitle,
        seoDescription: body.seoDescription,
      },
    });

    // option name -> (value -> id)
    const optionValueIds = new Map<string, Map<string, number>>();
    for (const [position, opt] of body.options.entries()) {
      const option = await tx.productOption.create({
        data: { productId: created.id, name: opt.name, position },
      });
      const valueMap = new Map<string, number>();
      for (const [vp, value] of opt.values.entries()) {
        const v = await tx.productOptionValue.create({
          data: { optionId: option.id, value, position: vp },
        });
        valueMap.set(value, v.id);
      }
      optionValueIds.set(opt.name, valueMap);
    }

    for (const variant of body.variants) {
      const created_ = await tx.variant.create({
        data: {
          productId: created.id,
          sku: variant.sku,
          priceIdr: variant.priceIdr,
          compareAtPriceIdr: variant.compareAtPriceIdr ?? null,
          costIdr: variant.costIdr ?? null,
          weightGrams: variant.weightGrams,
          lengthCm: variant.lengthCm,
          widthCm: variant.widthCm,
          heightCm: variant.heightCm,
          barcode: variant.barcode ?? null,
          isPreorder: variant.isPreorder,
          preorderEtaDate: variant.preorderEtaDate ? new Date(variant.preorderEtaDate) : null,
          preorderQuota: variant.preorderQuota ?? null,
          isDefault: variant.isDefault,
        },
      });
      for (const [optIdx, value] of variant.optionValues.entries()) {
        const optName = body.options[optIdx]?.name;
        const valueId = optName ? optionValueIds.get(optName)?.get(value) : undefined;
        if (valueId) {
          await tx.variantOptionValue.create({ data: { variantId: created_.id, optionValueId: valueId } });
        }
      }
    }

    return tx.product.findUniqueOrThrow({
      where: { id: created.id },
      include: { options: { include: { values: true } }, variants: true },
    });
  });

  await logAdminAction({
    session,
    action: "product.created",
    entityType: "Product",
    entityId: product.id,
    afterJson: product,
  });
  return NextResponse.json({ product }, { status: 201 });
});
