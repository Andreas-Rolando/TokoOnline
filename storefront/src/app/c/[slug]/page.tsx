import { notFound } from "next/navigation";
import { Footer } from "@/components/footer";
import { ListingClient } from "@/components/listing-client";
import { listCategories, listProducts } from "@/lib/catalog";
import { toCatalogProduct } from "@/lib/products";

// No live database at build time (see PROGRESS.md) — render per-request, never during
// `next build`, since this queries Prisma directly (src/lib/catalog.ts).
export const dynamic = "force-dynamic";

export default async function CategoryPage({ params }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const categories = await listCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const baseProducts = (await listProducts({ categorySlug: slug })).map(toCatalogProduct);

  return (
    <div>
      <ListingClient title={category.name} breadcrumbLabel={category.name} baseProducts={baseProducts} />
      <Footer />
    </div>
  );
}
