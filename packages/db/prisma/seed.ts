// Seed data — dipetakan dari mock data yang sudah ada di storefront/src/lib/products.ts
// dan admin/src/lib/data.ts, supaya begitu frontend disambung ke API, tampilannya konsisten
// dengan yang sudah didesain.

import { PrismaClient, type ProductStatus } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const prisma = new PrismaClient();

const ARGON2ID_OPTS = { algorithm: 2 as const, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const SEED_ADMIN_PASSWORD = "Ndooo@2026";

const INDO_MONTHS: Record<string, number> = {
  januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5,
  juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11,
};

function parseIndoDate(text: string): Date {
  const [day, month, year] = text.toLowerCase().split(" ");
  return new Date(Date.UTC(Number(year), INDO_MONTHS[month] ?? 0, Number(day)));
}

function parseDims(dims: string): { lengthCm: number; widthCm: number; heightCm: number } {
  const [lengthCm, widthCm, heightCm] = dims.split("×").map((n) => Number(n.trim()));
  return { lengthCm, widthCm, heightCm };
}

type SeedProduct = {
  slug: string;
  name: string;
  category: string;
  categorySlug: string;
  price: number;
  compareAt?: number;
  tag?: "New" | "Sale" | "Best Seller" | "Pre-Order";
  isPreorder?: boolean;
  preorderEta?: string;
  preorderQuota?: number;
  colors: string[];
  sizes: string[];
  sizeStock: Record<string, number>;
  weightGrams: number;
  dims: string;
  description: string;
};

const PRODUCTS: SeedProduct[] = [
  {
    slug: "basic-oversized-tee", name: "Basic Oversized Tee", category: "Kaos", categorySlug: "kaos",
    price: 149000, tag: "New", colors: ["Default"], sizes: ["S", "M", "L", "XL"],
    sizeStock: { S: 12, M: 20, L: 15, XL: 8 }, weightGrams: 180, dims: "28×22×3",
    description: "Kaos oversized katun combed 24s, dijahit rapi dengan pola drop-shoulder. Adem dipakai harian, gampang dipadu.",
  },
  {
    slug: "utility-cargo-pants", name: "Utility Cargo Pants", category: "Celana", categorySlug: "celana",
    price: 349000, compareAt: 429000, tag: "Sale", colors: ["Default"], sizes: ["S", "M", "L", "XL"],
    sizeStock: { S: 6, M: 9, L: 0, XL: 4 }, weightGrams: 420, dims: "34×26×5",
    description: "Cargo pants dengan 6 kantong fungsional, bahan ripstop tahan lecek, cocok buat harian maupun jalan-jalan.",
  },
  {
    slug: "heavy-fleece-hoodie", name: "Heavy Fleece Hoodie", category: "Hoodie", categorySlug: "hoodie",
    price: 379000, tag: "New", isPreorder: true, preorderEta: "15 Oktober 2026", preorderQuota: 12,
    colors: ["Default"], sizes: ["S", "M", "L", "XL"], sizeStock: { S: 1, M: 1, L: 1, XL: 1 },
    weightGrams: 520, dims: "32×26×6",
    description: "Hoodie fleece 380gsm, brushed inside buat yang suka hangat. Batch terbatas, dibuat setelah pre-order ditutup.",
  },
  {
    slug: "trucker-denim-jacket", name: "Trucker Denim Jacket", category: "Jaket", categorySlug: "jaket",
    price: 549000, tag: "Best Seller", colors: ["Hitam", "Olive"], sizes: ["S", "M", "L", "XL"],
    sizeStock: { S: 0, M: 5, L: 3, XL: 0 }, weightGrams: 680, dims: "36×28×6",
    description: "Denim jacket klasik potongan trucker, washed supaya nggak kaku dari awal pakai. Best seller kita sejak launching.",
  },
  {
    slug: "coastal-shorts", name: "Coastal Shorts", category: "Celana Pendek", categorySlug: "celana-pendek",
    price: 199000, compareAt: 249000, tag: "Sale", colors: ["Default"], sizes: ["S", "M", "L", "XL"],
    sizeStock: { S: 10, M: 14, L: 6, XL: 0 }, weightGrams: 220, dims: "26×20×3",
    description: "Shorts quick-dry buat cuaca panas, elastic waist dengan tali serut, saku dalam buat dompet/HP.",
  },
  {
    slug: "weekend-knit-polo", name: "Weekend Knit Polo", category: "Kaos", categorySlug: "kaos",
    price: 259000, tag: "New", colors: ["Navy", "Cream"], sizes: ["S", "M", "L", "XL"],
    sizeStock: { S: 8, M: 10, L: 10, XL: 5 }, weightGrams: 210, dims: "28×22×3",
    description: "Polo rajut halus, kerah nggak gampang melar, pas buat semi-formal maupun santai.",
  },
  {
    slug: "aero-bomber-jacket", name: "Aero Bomber Jacket", category: "Jaket", categorySlug: "jaket",
    price: 599000, tag: "Pre-Order", isPreorder: true, preorderEta: "2 November 2026", preorderQuota: 8,
    colors: ["Default"], sizes: ["S", "M", "L", "XL"], sizeStock: { S: 1, M: 1, L: 1, XL: 1 },
    weightGrams: 610, dims: "34×27×6",
    description: "Bomber jacket water-resistant dengan lining hangat, dibikin per batch pre-order supaya kualitasnya konsisten.",
  },
  {
    slug: "trail-sandal", name: "Trail Sandal", category: "Sandal", categorySlug: "sandal",
    price: 179000, tag: "New", colors: ["Default"], sizes: ["S", "M", "L", "XL"],
    sizeStock: { S: 5, M: 9, L: 9, XL: 0 }, weightGrams: 340, dims: "30×18×10",
    description: "Sandal outdoor sol EVA empuk, strap adjustable, anti slip buat jalan basah.",
  },
];

async function main() {
  console.log("Seeding...");

  // ── Store settings ──────────────────────────────────────────
  await prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: "NDOOO",
      contactEmail: "hello@ndooo.id",
      contactPhone: "+62 812 3456 7890",
      whatsapp: "+62 812 3456 7890",
      address: "Jl. Sudirman No. 1, Jakarta Selatan",
      taxSettingsJson: {
        is_pkp: false,
        npwp: null,
        nominal_rate_percent: 12,
        dpp_factor_numerator: 11,
        dpp_factor_denominator: 12,
        price_display_mode: "inclusive",
        shipping_is_taxable: true,
      },
      shippingSettingsJson: {
        origin_address: { city: "Jakarta Selatan", postal_code: "12190" },
        handling_fee_idr: 0,
        free_shipping_min_subtotal_idr: 200000,
        free_shipping_max_subsidy_idr: 20000,
      },
    },
  });

  // ── Location default ────────────────────────────────────────
  const location = await prisma.location.upsert({
    where: { code: "MAIN" },
    update: {},
    create: {
      code: "MAIN",
      name: "Gudang Utama",
      isDefault: true,
      isActive: true,
      isSellable: true,
      addressJson: { city: "Jakarta Selatan", postal_code: "12190" },
    },
  });

  // ── Admin users (PRD §7.2) ──────────────────────────────────
  const passwordHash = await hash(SEED_ADMIN_PASSWORD, ARGON2ID_OPTS);
  const admins = [
    { email: "sari@ndooo.id", role: "owner" as const },
    { email: "yoga@ndooo.id", role: "manager" as const },
    { email: "indah@ndooo.id", role: "staff" as const },
    { email: "bimo@ndooo.id", role: "staff" as const },
  ];
  for (const admin of admins) {
    await prisma.adminUser.upsert({
      where: { email: admin.email },
      update: {},
      create: { email: admin.email, passwordHash, role: admin.role, isActive: true },
    });
  }
  const owner = await prisma.adminUser.findUniqueOrThrow({ where: { email: "sari@ndooo.id" } });

  // ── Categories ───────────────────────────────────────────────
  const categoryDefs = Array.from(
    new Map(PRODUCTS.map((p) => [p.categorySlug, p.category])).entries()
  );
  const categoryBySlug = new Map<string, number>();
  for (const [slug, name] of categoryDefs) {
    const cat = await prisma.category.upsert({
      where: { slug },
      update: {},
      create: { slug, name, isActive: true },
    });
    categoryBySlug.set(slug, cat.id);
  }

  // ── Collections ──────────────────────────────────────────────
  const collections = {
    new: await prisma.collection.upsert({
      where: { slug: "new" },
      update: {},
      create: { slug: "new", name: "New Arrival", type: "manual" },
    }),
    sale: await prisma.collection.upsert({
      where: { slug: "sale" },
      update: {},
      create: { slug: "sale", name: "Sale", type: "manual" },
    }),
    preorder: await prisma.collection.upsert({
      where: { slug: "preorder" },
      update: {},
      create: { slug: "preorder", name: "Pre-Order", type: "manual" },
    }),
  };

  // ── Products + options + variants + collection links ────────
  for (const p of PRODUCTS) {
    const { lengthCm, widthCm, heightCm } = parseDims(p.dims);
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        name: p.name,
        descriptionHtml: `<p>${p.description}</p>`,
        categoryId: categoryBySlug.get(p.categorySlug),
        status: "active" as ProductStatus,
        taxClass: "standard",
        seoTitle: p.name,
        seoDescription: p.description,
      },
    });

    const sizeOption = await prisma.productOption.create({
      data: { productId: product.id, name: "Ukuran", position: 0 },
    });
    const sizeValues = new Map<string, number>();
    for (const [i, size] of p.sizes.entries()) {
      const v = await prisma.productOptionValue.create({
        data: { optionId: sizeOption.id, value: size, position: i },
      });
      sizeValues.set(size, v.id);
    }

    let colorValues: Map<string, number> | null = null;
    if (p.colors.length > 1) {
      const colorOption = await prisma.productOption.create({
        data: { productId: product.id, name: "Warna", position: 1 },
      });
      colorValues = new Map<string, number>();
      for (const [i, color] of p.colors.entries()) {
        const v = await prisma.productOptionValue.create({
          data: { optionId: colorOption.id, value: color, position: i },
        });
        colorValues.set(color, v.id);
      }
    }

    let firstVariantId: number | null = null;
    for (const size of p.sizes) {
      for (const color of p.colors) {
        const skuSuffix = p.colors.length > 1 ? `${size}-${color.slice(0, 3).toUpperCase()}` : size;
        const sku = `${p.slug.slice(0, 12).toUpperCase()}-${skuSuffix}`;
        const stock = p.sizeStock[size] ?? 0;
        const variant = await prisma.variant.upsert({
          where: { sku },
          update: {},
          create: {
            productId: product.id,
            sku,
            priceIdr: p.price,
            compareAtPriceIdr: p.compareAt ?? null,
            weightGrams: p.weightGrams,
            lengthCm,
            widthCm,
            heightCm,
            isPreorder: !!p.isPreorder,
            preorderEtaDate: p.preorderEta ? parseIndoDate(p.preorderEta) : null,
            preorderQuota: p.preorderQuota ?? null,
            isDefault: size === p.sizes[0] && color === p.colors[0],
            isActive: true,
            stockOnHand: stock,
          },
        });
        firstVariantId ??= variant.id;

        await prisma.variantOptionValue.createMany({
          data: [
            { variantId: variant.id, optionValueId: sizeValues.get(size)! },
            ...(colorValues ? [{ variantId: variant.id, optionValueId: colorValues.get(color)! }] : []),
          ],
          skipDuplicates: true,
        });

        if (stock > 0) {
          await prisma.inventoryMovement.create({
            data: {
              variantId: variant.id,
              locationId: location.id,
              delta: stock,
              reason: "restock",
              referenceType: "seed",
              note: "Stok awal seed",
            },
          });
        }
      }
    }

    await prisma.productImage.create({
      data: { productId: product.id, storageKey: `placeholder/${p.slug}.jpg`, alt: p.name, position: 0 },
    });

    if (p.tag === "New") {
      await prisma.collectionProduct.upsert({
        where: { collectionId_productId: { collectionId: collections.new.id, productId: product.id } },
        update: {},
        create: { collectionId: collections.new.id, productId: product.id },
      });
    }
    if (p.compareAt) {
      await prisma.collectionProduct.upsert({
        where: { collectionId_productId: { collectionId: collections.sale.id, productId: product.id } },
        update: {},
        create: { collectionId: collections.sale.id, productId: product.id },
      });
    }
    if (p.isPreorder) {
      await prisma.collectionProduct.upsert({
        where: { collectionId_productId: { collectionId: collections.preorder.id, productId: product.id } },
        update: {},
        create: { collectionId: collections.preorder.id, productId: product.id },
      });
    }
  }

  // ── Promo (cocok dengan DISKON10 yang sekarang hardcode di storefront) ─
  await prisma.promotion.upsert({
    where: { code: "DISKON10" },
    update: {},
    create: {
      name: "Diskon 10%",
      code: "DISKON10",
      type: "percentage",
      value: 10,
      appliesTo: "all",
      maxDiscountIdr: 50000,
      excludesPreorder: true,
      isStackable: false,
      isActive: true,
    },
  });

  // ── Search synonyms (PRD §4) ────────────────────────────────
  const synonyms: [string, string][] = [
    ["hodie", "hoodie"],
    ["hodi", "hoodie"],
    ["sendal", "sandal"],
    ["hp", "handphone"],
    ["kaos", "t-shirt"],
    ["adidass", "adidas"],
    ["sepati", "sepatu"],
  ];
  for (const [term, mapsTo] of synonyms) {
    await prisma.searchSynonym.upsert({
      where: { term },
      update: { mapsTo },
      create: { term, mapsTo },
    });
  }

  // ── Payment & shipping provider configs (belum aktif — kredensial diisi lewat admin) ─
  await prisma.paymentGatewayConfig.upsert({
    where: { provider: "midtrans" },
    update: {},
    create: { provider: "midtrans", environment: "sandbox", isActive: false },
  });
  await prisma.shippingProviderConfig.upsert({
    where: { provider: "biteship" },
    update: {},
    create: { provider: "biteship", environment: "sandbox", isActive: false },
  });
  for (const courier of [
    { courierCode: "jne", name: "JNE" },
    { courierCode: "jnt", name: "J&T Express" },
    { courierCode: "sicepat", name: "SiCepat" },
    { courierCode: "anteraja", name: "AnterAja" },
  ]) {
    await prisma.shippingCourier.upsert({
      where: { courierCode: courier.courierCode },
      update: {},
      create: courier,
    });
  }

  // ── Theme + homepage sections dasar ─────────────────────────
  const theme = await prisma.theme.create({
    data: {
      status: "published",
      publishedAt: new Date(),
      tokensJson: {
        colors: { primary: "#1a1a1a", background: "#ffffff", accent: "#8a6d3b" },
        fontHeading: "Cormorant Garamond",
        fontBody: "Lora",
        radius: "soft",
        shadow: "subtle",
      },
    },
  });
  await prisma.homepageSection.createMany({
    data: [
      { themeId: theme.id, type: "hero", position: 0, configJson: { title: "NDOOO" }, isVisible: true },
      {
        themeId: theme.id,
        type: "product_carousel",
        position: 1,
        configJson: { mode: "auto", source: "best_seller" },
        isVisible: true,
      },
    ],
  });

  console.log("Seed selesai.");
  console.log(`Admin login (semua role): password = "${SEED_ADMIN_PASSWORD}"`);
  for (const a of admins) console.log(`  - ${a.email} (${a.role})`);
  void owner;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
