import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { TrackingClient } from "@/components/tracking-client";

export const metadata = { title: "Lacak Pesanan — NDOOO" };

export default function TrackingPage() {
  return (
    <div>
      <Suspense fallback={null}>
        <TrackingClient />
      </Suspense>
      <Footer />
    </div>
  );
}
