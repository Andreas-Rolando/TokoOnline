import { ProductDetailClient } from "@/components/product-detail-client";

// Data produk sekarang datang dari DB (lihat /api/products/[id]), bukan array
// mock statis — jadi tidak ada lagi generateStaticParams/notFound() di sini.
// ProductDetailClient melakukan fetch di client (butuh cookie sesi admin) dan
// menangani sendiri kasus 404 / gagal memuat.
export default async function ProductDetailPage({ params }: PageProps<"/produk/[id]">) {
  const { id } = await params;
  return <ProductDetailClient productId={id} />;
}
