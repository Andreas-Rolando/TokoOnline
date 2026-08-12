"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, ShoppingBag, Truck } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { Container } from "./container";
import { btnIcon, cn } from "./ui";

const NAV_ITEMS = [
  { key: "home", label: "Home", href: "/" },
  { key: "new", label: "New Arrival", href: "/collection/new" },
  { key: "sale", label: "Sale", href: "/collection/sale" },
  { key: "preorder", label: "Pre-Order", href: "/collection/preorder" },
  { key: "all", label: "Semua Produk", href: "/collection/all" },
];

export function Header() {
  const pathname = usePathname();
  const { count } = useCart();

  const activeKey =
    pathname === "/"
      ? "home"
      : pathname.startsWith("/collection/")
        ? pathname.split("/")[2]
        : null;

  return (
    <div className="sticky top-0 z-50 bg-bg border-b border-divider">
      <Container className="flex items-center justify-between gap-3.5 pt-4 pb-2.5">
        <Link
          href="/"
          className="font-heading font-semibold italic text-[26px] tracking-[0.01em] text-text"
        >
          NDOOO
        </Link>
        <div className="flex items-center gap-1.5">
          <Link href="/cari" aria-label="Cari" className={btnIcon}>
            <Search size={19} />
          </Link>
          <Link href="/lacak-pesanan" aria-label="Lacak Pesanan" className={btnIcon}>
            <Truck size={19} />
          </Link>
          <Link href="/keranjang" aria-label="Keranjang" className={btnIcon}>
            <ShoppingBag size={19} />
            {count > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-[3px] rounded-full bg-accent text-neutral-100 text-[10px] leading-[15px] text-center font-body">
                {count}
              </span>
            )}
          </Link>
        </div>
      </Container>
      <Container className="flex gap-2 overflow-x-auto pt-0.5 pb-3.5">
        {NAV_ITEMS.map((item) => {
          const active = item.key === activeKey;
          return (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "flex-none text-[13px] px-3.5 py-1.5 rounded-full whitespace-nowrap border transition-colors",
                active
                  ? "bg-accent/10 border-accent text-accent-700"
                  : "bg-transparent border-divider text-text hover:bg-text/[0.04]"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </Container>
    </div>
  );
}
