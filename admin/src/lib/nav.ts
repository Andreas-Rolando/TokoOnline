import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Boxes,
  CreditCard,
  FolderTree,
  Landmark,
  LayoutDashboard,
  Palette,
  Receipt,
  Settings,
  Shirt,
  TicketPercent,
  Truck,
} from "lucide-react";
import type { ModuleId, Role } from "./types";

export type NavDef = {
  id: ModuleId;
  label: string;
  href: string;
  icon: LucideIcon;
  roles: Role[];
};

export const NAV_DEFS: NavDef[] = [
  { id: "dashboard", label: "Dashboard", href: "/", icon: LayoutDashboard, roles: ["owner", "manager", "staff"] },
  { id: "products", label: "Produk", href: "/produk", icon: Shirt, roles: ["owner", "manager"] },
  { id: "catalog", label: "Kategori & Collection", href: "/kategori-collection", icon: FolderTree, roles: ["owner", "manager"] },
  { id: "inventory", label: "Inventory", href: "/inventory", icon: Boxes, roles: ["owner", "manager", "staff"] },
  { id: "orders", label: "Order", href: "/order", icon: Receipt, roles: ["owner", "manager", "staff"] },
  { id: "promo", label: "Promo", href: "/promo", icon: TicketPercent, roles: ["owner", "manager"] },
  { id: "shipping", label: "Pengiriman", href: "/pengiriman", icon: Truck, roles: ["owner", "manager"] },
  { id: "payment", label: "Pembayaran", href: "/pembayaran", icon: CreditCard, roles: ["owner"] },
  { id: "tax", label: "Pajak", href: "/pajak", icon: Landmark, roles: ["owner"] },
  { id: "theme", label: "Tampilan Toko", href: "/tampilan-toko", icon: Palette, roles: ["owner", "manager"] },
  { id: "settings", label: "Pengaturan", href: "/pengaturan", icon: Settings, roles: ["owner"] },
  { id: "reports", label: "Laporan", href: "/laporan", icon: BarChart3, roles: ["owner", "manager"] },
];

export const MODULE_TITLES: Record<ModuleId, [string, string]> = {
  dashboard: ["Ringkasan", "Dashboard"],
  products: ["Katalog", "Produk"],
  catalog: ["Katalog", "Kategori & Collection"],
  inventory: ["Operasional", "Inventory"],
  orders: ["Operasional", "Order"],
  promo: ["Marketing", "Promo"],
  shipping: ["Operasional", "Pengiriman"],
  payment: ["Keuangan", "Pembayaran"],
  tax: ["Keuangan", "Pajak"],
  theme: ["Storefront", "Tampilan Toko"],
  settings: ["Sistem", "Pengaturan"],
  reports: ["Keuangan", "Laporan"],
};

export const AUDIT_LOGGED_MODULES: ModuleId[] = ["products", "inventory", "orders", "tax", "promo"];

export function moduleAllowedForRole(id: ModuleId, role: Role): boolean {
  const def = NAV_DEFS.find((n) => n.id === id);
  return !!def && def.roles.includes(role);
}
