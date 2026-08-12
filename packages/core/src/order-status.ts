// Order status machine — PRD_1.md §3.3 (diagram) + §15.1 (pembatalan) + §15.3 (stock_shortfall).
// Transisi hanya maju sesuai panah (§3.3) — setiap perubahan wajib masuk OrderStatusLog.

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
  // §15.4 — retur setelah diterima juga bermuara ke refund, bukan cuma lewat `cancelled`.
  delivered: ["completed", "refunded"],
  completed: ["refunded"],
  cancelled: ["refunded"],
  refunded: [],
  expired: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

/** §15.1 — jendela pembatalan mandiri oleh pembeli sendiri (1 jam setelah `paid`). */
export const SELF_CANCEL_WINDOW_MS = 60 * 60 * 1000;
