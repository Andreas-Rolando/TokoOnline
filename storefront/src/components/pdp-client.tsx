"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, CreditCard, Truck } from "lucide-react";
import { COLOR_HEX } from "@/lib/colors";
import { useCart } from "@/lib/cart-context";
import { fmtIDR } from "@/lib/format";
import type { ApiProductDetail, ApiVariantDetail, CartItemMeta, CatalogProduct } from "@/lib/types";
import { MixCartWarning } from "./mix-cart-warning";
import { Plate } from "./plate";
import { ProductCard } from "./product-card";
import { StarRating } from "./star-rating";
import { btnDark, cn } from "./ui";

function formatEta(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

function formatReviewDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}

// Resolve the set of Variant.optionValues (PRD §3.1 generic variant axis) a variant carries
// into a plain optionId -> optionValueId map, for comparing against the user's selection.
function variantSelectionMap(variant: ApiVariantDetail): Record<number, number> {
  const map: Record<number, number> = {};
  for (const ov of variant.optionValues) map[ov.optionValue.optionId] = ov.optionValue.id;
  return map;
}

export function PdpClient({
  product,
  relatedProducts,
}: {
  product: ApiProductDetail;
  relatedProducts: CatalogProduct[];
}) {
  const router = useRouter();
  const cart = useCart();
  const [localWarning, setLocalWarning] = useState(false);
  const [qty, setQty] = useState(1);

  // Pre-select option groups that only have one possible value — nothing to choose there.
  const [selected, setSelected] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    for (const opt of product.options) {
      if (opt.values.length === 1) init[opt.id] = opt.values[0].id;
    }
    return init;
  });

  const allSelected = product.options.every((o) => selected[o.id] != null);

  const selectedVariant = useMemo<ApiVariantDetail | null>(() => {
    if (product.options.length === 0) {
      return product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null;
    }
    if (!allSelected) return null;
    return (
      product.variants.find((v) => {
        const map = variantSelectionMap(v);
        return product.options.every((o) => map[o.id] === selected[o.id]);
      }) ?? null
    );
  }, [product, selected, allSelected]);

  const cheapestVariant = useMemo(
    () => product.variants.reduce<ApiVariantDetail | null>((min, v) => (min === null || v.priceIdr < min.priceIdr ? v : min), null),
    [product]
  );
  const displayVariant = selectedVariant ?? cheapestVariant;

  // PRD §5.2 — stock-0 combinations stay visible but disabled, never hidden.
  function valueAvailability(optionId: number, valueId: number): { exists: boolean; anyInStock: boolean } {
    const candidate = { ...selected, [optionId]: valueId };
    const matching = product.variants.filter((v) => {
      const map = variantSelectionMap(v);
      return Object.entries(candidate).every(([oId, vId]) => map[Number(oId)] === vId);
    });
    return { exists: matching.length > 0, anyInStock: matching.some((v) => v.isPreorder || v.availableStock > 0) };
  }

  const selectedValueStrings = product.options
    .map((o) => o.values.find((v) => v.id === selected[o.id])?.value)
    .filter((v): v is string => Boolean(v));
  const plateColorName = selectedValueStrings.find((v) => v in COLOR_HEX);

  const stockLabel = useMemo(() => {
    if (!selectedVariant) return { text: "Pilih varian buat lihat stok", color: "text-text/60" };
    if (selectedVariant.isPreorder) {
      return {
        text: `Tersedia untuk pre-order · dikirim ${formatEta(selectedVariant.preorderEtaDate)}`,
        color: "text-accent-700",
      };
    }
    if (selectedVariant.availableStock > 0) {
      return {
        text: `Stok tersedia: ${selectedVariant.availableStock}`,
        color: selectedVariant.availableStock <= 3 ? "text-accent-700" : "text-text/60",
      };
    }
    return { text: "Stok habis untuk varian ini", color: "text-danger" };
  }, [selectedVariant]);

  const addDisabled = !selectedVariant || (!selectedVariant.isPreorder && selectedVariant.availableStock <= 0);
  const addLabel = selectedVariant?.isPreorder ? "Pesan Pre-Order" : "Tambah ke Keranjang";

  function handleAdd() {
    if (!selectedVariant) return;
    const variantLabel = product.options
      .map((o) => {
        const val = o.values.find((v) => v.id === selected[o.id]);
        return val ? `${o.name}: ${val.value}` : null;
      })
      .filter((v): v is string => Boolean(v))
      .join(" · ");
    const image = selectedVariant.images[0] ?? product.images[0];
    const meta: CartItemMeta = {
      productSlug: product.slug,
      productName: product.name,
      variantLabel,
      sku: selectedVariant.sku,
      imageKey: image?.storageKey ?? null,
      unitPriceIdr: selectedVariant.priceIdr,
      compareAtPriceIdr: selectedVariant.compareAtPriceIdr,
      isPreorder: selectedVariant.isPreorder,
      preorderEtaDate: selectedVariant.preorderEtaDate,
    };
    const result = cart.addItem(selectedVariant.id, qty, meta);
    if (result.ok) router.push("/keranjang");
    else if (result.blockedByMixing) setLocalWarning(true);
  }

  return (
    <div className="pt-5 pb-16 max-w-[1280px] mx-auto px-[18px]">
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-1 bg-transparent border-none text-text/60 text-[13px] cursor-pointer p-0 mb-4"
      >
        <ChevronLeft size={14} />
        Kembali
      </button>

      <div
        className="grid gap-9"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))" }}
      >
        <div>
          <Plate
            colorName={plateColorName}
            aspect="4/5"
            borderWidth={6}
            caption={`product photo — ${product.name}`}
          />
        </div>

        <div>
          <div className="text-[11px] tracking-[0.1em] uppercase text-text/50 mb-1.5">
            {product.category?.name}
          </div>
          <h1 className="mb-2">{product.name}</h1>
          {product.reviewCount > 0 && (
            <div className="mb-3.5">
              <StarRating rating={product.avgRating ?? 0} reviewCount={product.reviewCount} />
            </div>
          )}

          <div className="flex items-baseline gap-2.5 mb-1">
            <span
              className={cn(
                "font-heading font-semibold text-[28px]",
                displayVariant?.compareAtPriceIdr ? "text-accent-700" : "text-text"
              )}
            >
              {fmtIDR(displayVariant?.priceIdr ?? 0)}
            </span>
            {displayVariant?.compareAtPriceIdr && (
              <span className="text-[15px] text-text/45 line-through">
                {fmtIDR(displayVariant.compareAtPriceIdr)}
              </span>
            )}
          </div>
          <div className="text-xs text-text/60 mb-[18px]">Harga sudah termasuk PPN</div>

          {localWarning && <MixCartWarning onDismiss={() => setLocalWarning(false)} />}

          {selectedVariant?.isPreorder && (
            <div className="border border-accent bg-accent/[0.08] rounded-md px-3.5 py-3 mb-[18px]">
              <div className="flex items-center gap-2 font-semibold text-accent-700 mb-1">
                <span className="border border-accent text-accent text-[10px] tracking-wide uppercase px-2 py-0.5 rounded-sm">
                  Pre-Order
                </span>
                Estimasi kirim {formatEta(selectedVariant.preorderEtaDate)}
              </div>
              {selectedVariant.preorderQuota != null && (
                <div className="text-xs opacity-75">
                  Sisa slot pre-order: {selectedVariant.preorderQuota}. Kamu bakal dikenai konfirmasi ETA
                  saat checkout.
                </div>
              )}
            </div>
          )}

          {product.options.map((opt) => (
            <div key={opt.id} className="mb-4">
              <div className="text-xs mb-2">
                {opt.name}
                {selected[opt.id] ? `: ${opt.values.find((v) => v.id === selected[opt.id])?.value}` : ""}
              </div>
              <div className="flex gap-2 flex-wrap">
                {opt.values.map((val) => {
                  const { exists, anyInStock } = valueAvailability(opt.id, val.id);
                  const disabled = !exists || !anyInStock;
                  const isSelected = selected[opt.id] === val.id;
                  return (
                    <button
                      key={val.id}
                      disabled={disabled}
                      onClick={() => !disabled && setSelected((s) => ({ ...s, [opt.id]: val.id }))}
                      className={cn(
                        "min-w-[44px] px-2.5 py-2 text-[13px] rounded-md border",
                        disabled
                          ? "cursor-not-allowed text-text/30 line-through border-divider"
                          : isSelected
                            ? "cursor-pointer bg-accent/10 border-accent text-accent-700"
                            : "cursor-pointer bg-transparent border-divider text-text"
                      )}
                    >
                      {val.value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className={cn("text-xs mb-[18px]", stockLabel.color)}>{stockLabel.text}</div>

          <div className="flex items-center gap-3.5 mb-3.5">
            <div className="flex items-center border border-divider rounded-md">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-[34px] h-[34px] bg-transparent border-none cursor-pointer text-text"
              >
                −
              </button>
              <div className="w-8 text-center text-sm">{qty}</div>
              <button
                onClick={() => setQty((q) => q + 1)}
                className="w-[34px] h-[34px] bg-transparent border-none cursor-pointer text-text"
              >
                +
              </button>
            </div>
          </div>

          <button onClick={handleAdd} disabled={addDisabled} className={btnDark}>
            {addLabel}
          </button>

          <div className="flex flex-col gap-2 mt-[18px] pt-4 border-t border-divider">
            <div className="flex items-center gap-2 text-xs opacity-75">
              <Truck size={15} stroke="#b68235" strokeWidth={2} />
              Kirim ke seluruh Indonesia via Biteship
            </div>
            <div className="flex items-center gap-2 text-xs opacity-75">
              <CreditCard size={15} stroke="#b68235" strokeWidth={2} />
              Pembayaran aman lewat Midtrans
            </div>
          </div>

          {product.descriptionHtml && (
            <div className="mt-[26px] pt-5 border-t border-divider">
              <h4 className="mb-2">Deskripsi</h4>
              <div
                className="text-justify opacity-85 [&_p]:m-0"
                dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
              />
            </div>
          )}
          {displayVariant && (
            <div className="mt-4 pt-4 border-t border-divider">
              <h4 className="mb-2">Info Pengiriman</h4>
              <p className="opacity-85 m-0 text-[13px]">
                Berat {displayVariant.weightGrams} gram · Dimensi kemasan {displayVariant.lengthCm}×
                {displayVariant.widthCm}×{displayVariant.heightCm} cm. Ongkir dihitung otomatis
                berdasarkan berat aktual vs volumetrik.
              </p>
            </div>
          )}
          <div className="mt-4 pt-4 border-t border-divider">
            <h4 className="mb-2">Kebijakan Retur</h4>
            <p className="opacity-85 m-0 text-[13px]">
              Retur diterima 7 hari sejak barang diterima untuk barang rusak/salah kirim (ongkir
              balik ditanggung toko) atau berubah pikiran dengan label masih terpasang (ongkir
              balik ditanggung pembeli).
            </p>
          </div>
        </div>
      </div>

      {product.reviews.length > 0 && (
        <div className="mt-11 border-t border-divider pt-6">
          <h3 className="mb-4">Ulasan Pembeli</h3>
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}
          >
            {product.reviews.map((r) => (
              <div key={r.id} className="border border-divider rounded-md p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <StarRating rating={r.rating} size={13} />
                  <span className="border border-accent text-accent text-[10px] px-1.5 py-0.5 rounded-sm">
                    Pembelian Terverifikasi
                  </span>
                </div>
                <div className="text-[11px] opacity-60 mb-1.5">{formatReviewDate(r.createdAt)}</div>
                {r.body && <p className="m-0 text-[13px] opacity-85">{r.body}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {relatedProducts.length > 0 && (
        <div className="mt-11">
          <h3 className="mb-4 border-b border-divider pb-2.5">Mungkin Kamu Suka</h3>
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))" }}
          >
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
