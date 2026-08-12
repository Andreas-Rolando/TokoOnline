import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { PdpClient } from "@/components/pdp-client";
import { getProductBySlug, listProducts } from "@/lib/catalog";
import { toCatalogProduct } from "@/lib/products";

// No live database at build time (see PROGRESS.md) — render per-request, never during
// `next build`, since this queries Prisma directly (src/lib/catalog.ts).
export const dynamic = "force-dynamic";

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  return {
    title: `${product.name} — NDOOO`,
    description: product.descriptionHtml ? stripHtml(product.descriptionHtml) : undefined,
  };
}

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const categorySlug = product.category?.slug;
  const relatedRows = categorySlug
    ? (await listProducts({ categorySlug })).filter((p) => p.id !== product.id)
    : [];
  const relatedFinal = (
    relatedRows.length > 0 ? relatedRows : (await listProducts({})).filter((p) => p.id !== product.id)
  )
    .slice(0, 4)
    .map(toCatalogProduct);

  const baseVariant = product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
  const inStockOrPreorder = product.variants.some((v) => v.isPreorder || v.availableStock > 0);

  // PRD §17.2 — JSON-LD Product structured data for SEO.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.descriptionHtml ? stripHtml(product.descriptionHtml) : product.name,
    sku: baseVariant?.sku,
    brand: { "@type": "Brand", name: "NDOOO" },
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.avgRating ?? 0,
            reviewCount: product.reviewCount,
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "IDR",
      price: baseVariant?.priceIdr ?? 0,
      availability: inStockOrPreorder ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PdpClient product={product} relatedProducts={relatedFinal} />
      <Footer />
    </div>
  );
}
