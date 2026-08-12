import type { ModuleId } from "./types";

const PREFIXES: Array<[string, ModuleId]> = [
  ["/produk", "products"],
  ["/kategori-collection", "catalog"],
  ["/inventory", "inventory"],
  ["/order", "orders"],
  ["/promo", "promo"],
  ["/pengiriman", "shipping"],
  ["/pembayaran", "payment"],
  ["/pajak", "tax"],
  ["/tampilan-toko", "theme"],
  ["/pengaturan", "settings"],
  ["/laporan", "reports"],
];

export function moduleIdFromPath(pathname: string): ModuleId {
  if (pathname === "/") return "dashboard";
  for (const [prefix, id] of PREFIXES) {
    if (pathname.startsWith(prefix)) return id;
  }
  return "dashboard";
}
