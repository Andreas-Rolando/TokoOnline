// Role gating — PRD_1.md §7.2. Cerminan persis admin/src/lib/nav.ts (moduleAllowedForRole)
// supaya UI dan API menegakkan aturan yang sama.

export type AdminRole = "owner" | "manager" | "staff";

export type ModuleId =
  | "dashboard"
  | "products"
  | "catalog"
  | "inventory"
  | "orders"
  | "promo"
  | "shipping"
  | "payment"
  | "tax"
  | "theme"
  | "settings"
  | "reports";

export const MODULE_ROLES: Record<ModuleId, AdminRole[]> = {
  dashboard: ["owner", "manager", "staff"],
  products: ["owner", "manager"],
  catalog: ["owner", "manager"],
  inventory: ["owner", "manager", "staff"],
  orders: ["owner", "manager", "staff"],
  promo: ["owner", "manager"],
  shipping: ["owner", "manager"],
  payment: ["owner"],
  tax: ["owner"],
  theme: ["owner", "manager"],
  settings: ["owner"],
  reports: ["owner", "manager"],
};

export function moduleAllowedForRole(id: ModuleId, role: AdminRole): boolean {
  return MODULE_ROLES[id]?.includes(role) ?? false;
}

/** Staff tidak bisa ubah harga varian ataupun kelas pajak (§7.2). */
export function canEditPrice(role: AdminRole): boolean {
  return role === "owner" || role === "manager";
}

/** Refund manual: Owner dan Manager, bukan Staff (§15.2). */
export function canApproveRefund(role: AdminRole): boolean {
  return role === "owner" || role === "manager";
}
