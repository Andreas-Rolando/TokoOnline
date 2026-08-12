import { notFound } from "next/navigation";
import { OrderDetailClient } from "@/components/order-detail-client";

// Data order sekarang dari API (lihat admin/src/app/api/orders/[id]/route.ts), bukan mock statis
// — jadi tidak ada lagi generateStaticParams/notFound di sisi server berdasarkan array mock.
// OrderDetailClient yang fetch by id dan menampilkan 404 sendiri kalau order tidak ada.
export default async function OrderDetailPage({ params }: PageProps<"/order/[id]">) {
  const { id } = await params;
  if (!id || !/^\d+$/.test(id)) notFound();

  return <OrderDetailClient orderId={Number(id)} />;
}
