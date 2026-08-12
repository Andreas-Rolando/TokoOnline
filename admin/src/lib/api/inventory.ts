// Tipe & fetcher untuk modul Inventory — dibaca dari admin/src/app/api/inventory/**.
// Sengaja dipisah dari src/lib/data.ts & types.ts (jangan diedit — dipakai agent lain secara paralel).

import { apiFetch } from "./client";

export type InventoryReason =
  | "restock"
  | "sale"
  | "return"
  | "adjustment"
  | "damage"
  | "correction"
  | "transfer";

export type InventoryRow = {
  variantId: number;
  sku: string;
  productName: string;
  label: string;
  stockOnHand: number;
  available: number;
  isPreorder: boolean;
  lowStock: boolean;
  outOfStock: boolean;
};

export type InventoryMovementRow = {
  id: number;
  variantId: number;
  locationId: number;
  delta: number;
  reason: InventoryReason;
  referenceType: string | null;
  referenceId: number | null;
  note: string | null;
  actorUserId: number | null;
  createdAt: string;
  variant: { sku: string; product: { name: string } };
  actor: { email: string } | null;
};

export async function fetchInventory(params: { q?: string; lowStock?: boolean } = {}): Promise<InventoryRow[]> {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.lowStock) qs.set("lowStock", "1");
  const query = qs.toString();
  const { rows } = await apiFetch<{ rows: InventoryRow[] }>(`/api/inventory${query ? `?${query}` : ""}`);
  return rows;
}

export async function fetchMovements(params: { variantId?: number } = {}): Promise<InventoryMovementRow[]> {
  const qs = new URLSearchParams();
  if (params.variantId) qs.set("variantId", String(params.variantId));
  const query = qs.toString();
  const { movements } = await apiFetch<{ movements: InventoryMovementRow[] }>(
    `/api/inventory/movements${query ? `?${query}` : ""}`
  );
  return movements;
}

export async function createMovement(payload: {
  variantId: number;
  locationId?: number;
  delta: number;
  reason: InventoryReason;
  note: string;
}): Promise<InventoryMovementRow> {
  const { movement } = await apiFetch<{ movement: InventoryMovementRow }>("/api/inventory/movements", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return movement;
}
