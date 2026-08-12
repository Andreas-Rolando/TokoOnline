export type Role = "owner" | "manager" | "staff";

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

export type ProductStatus = "active" | "draft" | "archived";

export type Variant = {
  id: string;
  sku: string;
  label: string;
  price_idr: number;
  stock: number;
  weight_grams: number;
  dims: string;
  is_preorder: boolean;
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  category: string;
  status: ProductStatus;
  slug: string;
  description: string;
  preorderEta: string;
  preorderQuota: string;
  variants: Variant[];
};

export type Category = { name: string; depth: number; count: number };

export type Collection = {
  name: string;
  type: "manual" | "rule";
  detail: string;
  count: number;
};

export type InventoryMovement = {
  sku: string;
  delta: number;
  reason: "restock" | "sale" | "damage" | "correction" | "adjustment";
  actor: string;
  when: string;
};

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "processing"
  | "waiting_stock"
  | "shipped"
  | "delivered"
  | "completed"
  | "cancelled"
  | "refunded"
  | "stock_shortfall";

export type OrderItem = {
  name: string;
  variant: string;
  sku: string;
  qty: number;
  price: number;
  subtotal: number;
};

export type Order = {
  id: string;
  order_number: string;
  customer: string;
  email: string;
  status: OrderStatus;
  fulfillment: "ready" | "preorder" | "mixed";
  date: string;
  courier: string;
  tracking: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  showRefund?: boolean;
};

export type Promotion = {
  name: string;
  code: string | null;
  type: "percentage" | "fixed_amount" | "free_shipping";
  value: string;
  period: string;
  excludes_preorder: boolean;
  active: boolean;
};

export type Courier = { name: string; active: boolean };
export type PaymentMethod = { name: string; active: boolean };

export type TransactionStatus = "settled" | "pending" | "refunded" | "expired";
export type Transaction = {
  ref: string;
  method: string;
  amount: number;
  status: TransactionStatus;
  webhook: string;
};

export type AdminUserRow = {
  name: string;
  email: string;
  role: "Owner" | "Manager" | "Staff";
  twofa: "Aktif" | "Nonaktif";
  lastLogin: string;
};

export type ThemeSection = {
  type: string;
  config: string;
  visible: boolean;
};
