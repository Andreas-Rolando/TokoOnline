import Link from "next/link";
import { fmtIDR } from "@/lib/format";
import { getBadgeLabel, getLowStockNote } from "@/lib/products";
import type { CatalogProduct } from "@/lib/types";
import { Badge } from "./badge";
import { Plate } from "./plate";

export function ProductCard({ product }: { product: CatalogProduct }) {
  const badge = getBadgeLabel(product);
  const lowStockNote = getLowStockNote(product);

  return (
    <Link href={`/p/${product.slug}`} className="group flex flex-col gap-2">
      <div className="relative">
        <Plate aspect="1/1" borderWidth={4} />
        {badge && <Badge label={badge} />}
      </div>
      <div>
        <div className="text-[10px] tracking-wider uppercase text-text/50 mb-0.5">
          {product.categoryName}
        </div>
        <div className="font-heading font-semibold text-[17px] leading-snug group-hover:text-accent transition-colors">
          {product.name}
        </div>
        <div className="flex items-baseline gap-2 mt-0.5">
          <span
            className={
              "font-heading font-semibold text-base " +
              (product.compareAtPriceIdr ? "text-accent-700" : "text-text")
            }
          >
            {fmtIDR(product.priceIdr)}
          </span>
          {product.compareAtPriceIdr && (
            <span className="text-xs text-text/45 line-through">{fmtIDR(product.compareAtPriceIdr)}</span>
          )}
        </div>
        {lowStockNote && <div className="text-[11px] text-accent-700 mt-0.5">{lowStockNote}</div>}
      </div>
    </Link>
  );
}
