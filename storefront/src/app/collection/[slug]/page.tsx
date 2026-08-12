import { notFound } from "next/navigation";
import { Footer } from "@/components/footer";
import { ListingClient } from "@/components/listing-client";
import { getCollectionProducts } from "@/lib/catalog";
import { COLLECTION_TITLES, toCatalogProduct, type CollectionKey } from "@/lib/products";

// No live database at build time (see PROGRESS.md) — render per-request, never during
// `next build`, since this queries Prisma directly (src/lib/catalog.ts).
export const dynamic = "force-dynamic";

const VALID_KEYS: CollectionKey[] = ["all", "new", "sale", "preorder"];

export default async function CollectionPage({ params }: PageProps<"/collection/[slug]">) {
  const { slug } = await params;
  if (!VALID_KEYS.includes(slug as CollectionKey)) notFound();

  const key = slug as CollectionKey;
  const title = COLLECTION_TITLES[key];
  const baseProducts = (await getCollectionProducts(key)).map(toCatalogProduct);

  return (
    <div>
      <ListingClient title={title} breadcrumbLabel={title} baseProducts={baseProducts} />
      <Footer />
    </div>
  );
}
