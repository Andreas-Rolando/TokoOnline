import Link from "next/link";
import { Star } from "lucide-react";
import { Container } from "@/components/container";
import { Footer } from "@/components/footer";
import { Plate } from "@/components/plate";
import { ProductCard } from "@/components/product-card";
import { btnPrimary, btnSecondary } from "@/components/ui";
import { listProducts } from "@/lib/catalog";
import { toCatalogProduct } from "@/lib/products";

// No live database at build time (see PROGRESS.md) — render per-request, never during
// `next build`, since this queries Prisma directly (src/lib/catalog.ts).
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [newArrivalRows, allRows] = await Promise.all([
    listProducts({ collectionSlug: "new" }),
    listProducts({}),
  ]);

  const featuredNew = newArrivalRows.slice(0, 4).map(toCatalogProduct);
  const newIds = new Set(featuredNew.map((p) => p.id));
  // No "best seller" flag/collection exists in the schema (PRD §3.1 has no such field) —
  // fall back to the next most-recent active products, excluding what's already shown above.
  const bestSellers = allRows
    .filter((p) => !newIds.has(p.id))
    .slice(0, 4)
    .map(toCatalogProduct);

  return (
    <div>
      {/* Hero */}
      <Container
        className="grid gap-7 items-center pt-7 pb-2"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}
      >
        <div>
          <div className="text-[11px] tracking-[0.12em] uppercase text-accent-700 mb-2.5">
            New Season
          </div>
          <h1 className="text-[48px] leading-[1.05] mb-3.5">
            Everyday pieces,
            <br />
            elevated.
          </h1>
          <p className="max-w-[44ch] opacity-80 mb-5">
            Koleksi basic yang dijahit rapi, dari kaos harian sampai jaket buat cuaca yang nggak
            bisa ditebak. Dikirim ke seluruh Indonesia.
          </p>
          <div className="flex gap-2.5 flex-wrap">
            <Link href="/collection/new" className={btnPrimary}>
              Shop New Arrivals
            </Link>
            <Link href="/collection/all" className={btnSecondary}>
              Semua Produk
            </Link>
          </div>
        </div>
        <Plate aspect="4/3" borderWidth={6} caption="hero photo — lookbook" />
      </Container>

      {/* Banner grid */}
      <Container
        className="grid gap-4 py-5"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}
      >
        <Link
          href="/collection/new"
          className="relative flex items-end p-4 border border-divider"
          style={{
            aspectRatio: "16/9",
            background:
              "repeating-linear-gradient(135deg,#facb8d 0px,#facb8d 2px,#f8f4f4 2px,#f8f4f4 22px)",
          }}
        >
          <div className="font-heading font-semibold text-[22px] bg-bg px-2.5 py-1">
            New Arrival →
          </div>
        </Link>
        <Link
          href="/collection/sale"
          className="relative flex items-end p-4 border border-divider"
          style={{
            aspectRatio: "16/9",
            background:
              "repeating-linear-gradient(135deg,#d7d3d3 0px,#d7d3d3 2px,#f8f4f4 2px,#f8f4f4 22px)",
          }}
        >
          <div className="font-heading font-semibold text-[22px] bg-bg px-2.5 py-1">Sale →</div>
        </Link>
      </Container>

      {/* Featured New Arrivals */}
      {featuredNew.length > 0 && (
        <Container className="py-5">
          <div className="flex items-baseline justify-between mb-3.5 border-b border-divider pb-2.5">
            <h2 className="m-0">New Arrivals</h2>
            <Link href="/collection/new" className="text-accent text-[13px] hover:underline">
              Lihat semua
            </Link>
          </div>
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}
          >
            {featuredNew.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </Container>
      )}

      {/* Brand story */}
      <Container
        className="grid gap-7 items-center py-5"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}
      >
        <Plate aspect="1/1" borderWidth={6} caption="brand photo — atelier" />
        <div>
          <h6 className="text-accent-700 mb-2">Our Story</h6>
          <h2 className="mb-2.5">Dibuat buat dipakai tiap hari</h2>
          <p className="text-justify opacity-85 m-0">
            NDOOO mulai dari satu pertanyaan simpel: kenapa basic wear yang enak dipakai susah
            dicari dalam harga yang masuk akal? Tiap piece kita jahit dengan bahan yang kita tes
            sendiri, di workshop kecil, sebelum naik produksi. No hype drop, cuma pieces yang bakal
            lu pakai sampai lecek.
          </p>
        </div>
      </Container>

      {/* Best Sellers */}
      {bestSellers.length > 0 && (
        <Container className="py-5">
          <div className="flex items-baseline justify-between mb-3.5 border-b border-divider pb-2.5">
            <h2 className="m-0">Best Sellers</h2>
            <Link href="/collection/all" className="text-accent text-[13px] hover:underline">
              Lihat semua
            </Link>
          </div>
          <div
            className="grid gap-4 overflow-x-auto pb-1.5"
            style={{ gridAutoFlow: "column", gridAutoColumns: "190px" }}
          >
            {bestSellers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </Container>
      )}

      {/* Testimonial */}
      <div className="max-w-[900px] mx-auto px-[18px] py-8 text-center">
        <Star size={26} stroke="#b68235" strokeWidth={1.5} className="mx-auto mb-3.5" />
        <p className="font-heading text-[22px] italic mb-2.5">
          &ldquo;Bahan hoodie-nya tebal tapi tetep adem dipake, jahitannya juga rapi banget. Worth
          it.&rdquo;
        </p>
        <div className="text-[13px] opacity-60">— Raras A., Jakarta</div>
      </div>

      {/* Newsletter */}
      <div className="bg-surface py-9 px-[18px] mt-2">
        <div className="max-w-[520px] mx-auto text-center">
          <h3 className="mb-1.5">Jangan Ketinggalan Drop Baru</h3>
          <p className="opacity-75 mb-4">
            Daftar buat info restock, pre-order baru, dan promo duluan.
          </p>
          <form className="flex gap-2">
            <input
              type="email"
              placeholder="Email kamu"
              className="flex-1 min-h-9 px-3 text-sm bg-bg border border-divider rounded-md focus-visible:border-accent focus-visible:outline-none"
            />
            <button type="submit" className="font-heading font-semibold text-sm text-accent border border-accent bg-transparent px-[18px] py-2 rounded-md cursor-pointer hover:bg-accent/12">
              Daftar
            </button>
          </form>
        </div>
      </div>

      <Footer />
    </div>
  );
}
