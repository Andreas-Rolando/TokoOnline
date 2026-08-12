// Tipe, konstanta & fetcher untuk modul Order — dibaca dari admin/src/app/api/orders/**
// dan packages/db/prisma/schema.prisma (enum OrderStatus/FulfillmentType/RefundRequestStatus).
// Sengaja dipisah dari src/lib/data.ts & types.ts (jangan diedit — dipakai agent lain secara paralel).

import { apiFetch } from "./client";

// ── Status machine (mirror read-only dari packages/core/src/order-status.ts) ──────────────
// Duplikasi sengaja: file itu meng-import "@ndooo/db"/argon2 lewat barrel "@ndooo/core", yang
// tidak aman di-bundle ke client component. Server tetap satu-satunya sumber kebenaran —
// canTransitionOrderStatus() di sana yang benar-benar menegakkan aturan (balas 400
// INVALID_TRANSITION kalau salah); daftar di bawah ini hanya dipakai untuk menyaring pilihan
// di dropdown supaya tidak menawarkan transisi yang pasti ditolak server.

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "processing"
  | "waiting_stock"
  | "stock_shortfall"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled"
  | "refunded"
  | "expired";

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "expired", "cancelled"],
  paid: ["processing", "waiting_stock", "stock_shortfall", "cancelled"],
  waiting_stock: ["processing", "cancelled"],
  stock_shortfall: ["processing", "waiting_stock", "refunded", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "refunded"],
  delivered: ["completed", "refunded"],
  completed: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
  expired: [],
};

export const ORDER_STATUS_META: Record<OrderStatus, [label: string, tagClass: string]> = {
  pending_payment: ["Menunggu Bayar", "tag-outline"],
  paid: ["Dibayar", "tag-accent"],
  processing: ["Diproses", "tag-accent"],
  waiting_stock: ["Menunggu Stok (PO)", "tag-accent-2"],
  stock_shortfall: ["Stok Kurang", "tag-accent-2"],
  shipped: ["Dikirim", "tag-accent"],
  delivered: ["Diterima", "tag-accent"],
  completed: ["Selesai", "tag-neutral"],
  cancelled: ["Dibatalkan", "tag-outline"],
  refunded: ["Direfund", "tag-outline"],
  expired: ["Kedaluwarsa", "tag-outline"],
};

export function orderStatusInfo(status: string): [label: string, tagClass: string] {
  return ORDER_STATUS_META[status as OrderStatus] ?? [status, "tag-neutral"];
}

/** Refund manual: Owner dan Manager, bukan Staff (PRD §15.2) — mirror packages/core/src/rbac.ts. */
export function canApproveRefund(role: "owner" | "manager" | "staff"): boolean {
  return role === "owner" || role === "manager";
}

// ── Tipe respons API ───────────────────────────────────────────────────────────────────────

export type FulfillmentType = "ready" | "preorder" | "mixed";

export type OrderListItem = {
  id: number;
  orderNumber: string;
  email: string;
  phone: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
  grandTotalIdr: number;
  placedAt: string;
  items: { id: number }[];
  shipments: { trackingNumber: string | null; status: string }[];
};

export type OrderItemDetail = {
  id: number;
  orderId: number;
  variantId: number | null;
  locationId: number | null;
  productName: string;
  variantLabel: string;
  sku: string;
  taxClass: "standard" | "luxury" | "exempt";
  unitPriceIdr: number;
  qty: number;
  lineTotalIdr: number;
  lineDiscountIdr: number;
  lineTaxIdr: number;
  isPreorder: boolean;
  variant: { sku: string } | null;
};

export type OrderStatusLogEntry = {
  id: number;
  orderId: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  actorUserId: number | null;
  note: string | null;
  createdAt: string;
  actor: { email: string } | null;
};

export type PaymentRecord = {
  id: number;
  orderId: number;
  gateway: string;
  gatewayReference: string;
  method: string;
  amountIdr: number;
  status: "pending" | "settled" | "failed" | "expired" | "refunded";
  paidAt: string | null;
  createdAt: string;
};

export type ShipmentRecord = {
  id: number;
  orderId: number;
  courierCode: string;
  serviceCode: string;
  serviceName: string;
  trackingNumber: string | null;
  costIdr: number;
  actualWeightGrams: number;
  volumetricWeightGrams: number;
  chargeableWeightGrams: number;
  status: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
};

export type RefundRequestStatus = "requested" | "approved" | "rejected" | "transferred" | "confirmed";

export type RefundRequestRecord = {
  id: number;
  orderId: number;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  amountIdr: number;
  reason: string | null;
  status: RefundRequestStatus;
  proofOfTransferKey: string | null;
  approvedByUserId: number | null;
  createdAt: string;
};

export const REFUND_TRANSITIONS: Record<RefundRequestStatus, RefundRequestStatus[]> = {
  requested: ["approved", "rejected"],
  approved: ["transferred", "rejected"],
  transferred: ["confirmed"],
  rejected: [],
  confirmed: [],
};

export type OrderDetail = {
  id: number;
  orderNumber: string;
  customerId: number | null;
  customer: { id: number; email: string; phone: string | null } | null;
  email: string;
  phone: string;
  status: OrderStatus;
  fulfillmentType: FulfillmentType;
  subtotalIdr: number;
  discountIdr: number;
  shippingIdr: number;
  taxIdr: number;
  grandTotalIdr: number;
  shippingAddressJson: unknown;
  preorderEtaDate: string | null;
  internalNote: string | null;
  placedAt: string;
  updatedAt: string;
  items: OrderItemDetail[];
  statusLogs: OrderStatusLogEntry[];
  payments: PaymentRecord[];
  shipments: ShipmentRecord[];
  refundRequests: RefundRequestRecord[];
};

// ── Fetchers ─────────────────────────────────────────────────────────────────────────────

export async function listOrders(params: {
  status?: OrderStatus;
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ orders: OrderListItem[]; total: number; page: number; pageSize: number }> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page ?? 1));
  qs.set("pageSize", String(params.pageSize ?? 20));
  return apiFetch(`/api/orders?${qs.toString()}`);
}

export async function getOrder(id: number | string): Promise<OrderDetail> {
  const { order } = await apiFetch<{ order: OrderDetail }>(`/api/orders/${id}`);
  return order;
}

export type ShipmentInput = {
  courierCode: string;
  serviceCode: string;
  serviceName: string;
  trackingNumber: string;
  costIdr: number;
  actualWeightGrams: number;
  volumetricWeightGrams: number;
  chargeableWeightGrams: number;
};

export async function updateOrder(
  id: number | string,
  payload: { status?: OrderStatus; note?: string; internalNote?: string; shipment?: ShipmentInput }
): Promise<OrderDetail> {
  const { order } = await apiFetch<{ order: OrderDetail }>(`/api/orders/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return order;
}

export async function createRefundRequest(
  orderId: number | string,
  payload: { bankName: string; accountNumber: string; accountHolderName: string; amountIdr: number; reason?: string }
): Promise<RefundRequestRecord> {
  const { refund } = await apiFetch<{ refund: RefundRequestRecord }>(`/api/orders/${orderId}/refund`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return refund;
}

export async function updateRefundRequest(
  orderId: number | string,
  payload: { refundId: number; status: RefundRequestStatus; proofOfTransferKey?: string }
): Promise<RefundRequestRecord> {
  const { refund } = await apiFetch<{ refund: RefundRequestRecord }>(`/api/orders/${orderId}/refund`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return refund;
}
