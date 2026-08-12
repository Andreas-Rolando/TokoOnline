"use client";

import { useMemo, useState } from "react";
import { Container } from "@/components/container";
import { ProductCard } from "@/components/product-card";
import { isInStock } from "@/lib/products";
import type { CatalogProduct } from "@/lib/types";
import { cn } from "./ui";

type Availability = "semua" | "tersedia" | "preorder";
type PriceRange = "semua" | "under200" | "200to400" | "over400";
type SortBy = "terbaru" | "termurah" | "termahal";

const AVAILABILITY_DEFS: [Availability, string][] = [
  ["semua", "Semua"],
  ["tersedia", "Tersedia"],
  ["preorder", "Pre-Order"],
];

const PRICE_DEFS: [PriceRange, string][] = [
  ["semua", "Semua Harga"],
  ["under200", "< Rp 200rb"],
  ["200to400", "Rp 200–400rb"],
  ["over400", "> Rp 400rb"],
];

function chipClass(active: boolean) {
  return cn(
    "text-xs px-3 py-1.5 rounded-full cursor-pointer border transition-colors",
    active ? "bg-accent/10 border-accent text-accent-700" : "bg-transparent border-divider text-text"
  );
}

export function ListingClient({
  title,
  breadcrumbLabel,
  baseProducts,
}: {
  title: string;
  breadcrumbLabel: string;
  baseProducts: CatalogProduct[];
}) {
  const [availability, setAvailability] = useState<Availability>("semua");
  const [priceRange, setPriceRange] = useState<PriceRange>("semua");
  const [sortBy, setSortBy] = useState<SortBy>("terbaru");

  const products = useMemo(() => {
    let filtered = baseProducts.filter((p) => {
      if (availability === "tersedia" && (p.isPreorder || !isInStock(p))) return false;
      if (availability === "preorder" && !p.isPreorder) return false;
      if (priceRange === "under200" && p.priceIdr >= 200000) return false;
      if (priceRange === "200to400" && (p.priceIdr < 200000 || p.priceIdr > 400000)) return false;
      if (priceRange === "over400" && p.priceIdr <= 400000) return false;
      return true;
    });
    if (sortBy === "termurah") filtered = [...filtered].sort((a, b) => a.priceIdr - b.priceIdr);
    else if (sortBy === "termahal") filtered = [...filtered].sort((a, b) => b.priceIdr - a.priceIdr);
    return filtered;
  }, [baseProducts, availability, priceRange, sortBy]);

  return (
    <Container className="pt-5 pb-16">
      <div className="text-xs opacity-60 mb-1.5">Home / {breadcrumbLabel}</div>
      <div className="flex items-baseline justify-between gap-3 flex-wrap mb-4">
        <h1 className="m-0">{title}</h1>
        <div className="text-[13px] opacity-60">{products.length} produk</div>
      </div>

      <div className="flex gap-5 flex-wrap items-center py-3 border-y border-divider mb-5">
        <div className="flex gap-1.5 flex-wrap">
          {AVAILABILITY_DEFS.map(([key, label]) => (
            <button key={key} className={chipClass(availability === key)} onClick={() => setAvailability(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="w-px h-5 bg-divider" />
        <div className="flex gap-1.5 flex-wrap">
          {PRICE_DEFS.map(([key, label]) => (
            <button key={key} className={chipClass(priceRange === key)} onClick={() => setPriceRange(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <label className="text-xs opacity-60">Urutkan</label>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="min-h-8 px-2 text-[13px] bg-transparent border border-divider rounded-md"
          >
            <option value="terbaru">Terbaru</option>
            <option value="termurah">Harga terendah</option>
            <option value="termahal">Harga tertinggi</option>
          </select>
        </div>
      </div>

      {products.length > 0 ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 px-[18px] opacity-60">
          Nggak ada produk yang cocok dengan filter ini.
        </div>
      )}
    </Container>
  );
}
