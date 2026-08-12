import { Suspense } from "react";
import { Footer } from "@/components/footer";
import { SearchClient } from "@/components/search-client";

export const metadata = { title: "Cari — NDOOO" };

export default function SearchPage() {
  return (
    <div>
      <Suspense fallback={null}>
        <SearchClient />
      </Suspense>
      <Footer />
    </div>
  );
}
