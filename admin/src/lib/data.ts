import type {
  AdminUserRow,
  Category,
  Collection,
  Courier,
  InventoryMovement,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Promotion,
  ThemeSection,
  Transaction,
} from "./types";
import { fmtIDR } from "./format";

export const CATEGORIES: Category[] = [
  { name: "Pria", depth: 0, count: 14 },
  { name: "Atasan", depth: 1, count: 9 },
  { name: "Kemeja", depth: 2, count: 4 },
  { name: "Kaos", depth: 2, count: 5 },
  { name: "Bawahan", depth: 1, count: 5 },
  { name: "Celana", depth: 2, count: 5 },
  { name: "Wanita", depth: 0, count: 6 },
  { name: "Aksesoris", depth: 0, count: 8 },
  { name: "Tas", depth: 1, count: 3 },
  { name: "Jam Tangan", depth: 1, count: 2 },
  { name: "Alas Kaki", depth: 0, count: 4 },
  { name: "Sneakers", depth: 1, count: 2 },
  { name: "Sandal", depth: 1, count: 2 },
];

export const COLLECTIONS: Collection[] = [
  { name: "New Arrival", type: "rule", detail: "created_at > 30 hari yang lalu", count: 12 },
  { name: "Sale", type: "rule", detail: "compare_at_price_idr IS NOT NULL", count: 8 },
  { name: "Pre-Order", type: "manual", detail: "6 produk dikurasi manual", count: 6 },
  { name: "Best Seller", type: "manual", detail: "10 produk dikurasi manual", count: 10 },
];

export const PRODUCTS: Product[] = [
  {
    id: "p1",
    name: "Kemeja Lengan Panjang Linen",
    sku: "KLL",
    category: "Pria / Atasan / Kemeja",
    status: "active",
    slug: "kemeja-lengan-panjang-linen",
    description: "Kemeja linen premium, breathable untuk iklim tropis.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v1", sku: "KLL-S-PTH", label: "S / Putih", price_idr: 249000, stock: 18, weight_grams: 250, dims: "32×24×3", is_preorder: false },
      { id: "v2", sku: "KLL-M-PTH", label: "M / Putih", price_idr: 249000, stock: 4, weight_grams: 260, dims: "33×25×3", is_preorder: false },
      { id: "v3", sku: "KLL-L-NVY", label: "L / Navy", price_idr: 259000, stock: 0, weight_grams: 0, dims: "", is_preorder: false },
    ],
  },
  {
    id: "p2",
    name: "Kaos Polos Combed 30s",
    sku: "KPC",
    category: "Pria / Atasan / Kaos",
    status: "active",
    slug: "kaos-polos-combed-30s",
    description: "Kaos combed 30s, potongan reguler.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v4", sku: "KPC-M-BLK", label: "M / Hitam", price_idr: 99000, stock: 42, weight_grams: 150, dims: "28×20×2", is_preorder: false },
      { id: "v5", sku: "KPC-L-BLK", label: "L / Hitam", price_idr: 99000, stock: 31, weight_grams: 160, dims: "29×21×2", is_preorder: false },
    ],
  },
  {
    id: "p3",
    name: "Hoodie Fleece Oversize",
    sku: "HFO",
    category: "Pria / Atasan",
    status: "active",
    slug: "hoodie-fleece-oversize",
    description: "Hoodie fleece 320gsm, fit oversize.",
    preorderEta: "15 Oktober 2026",
    preorderQuota: "100",
    variants: [
      { id: "v6", sku: "HFO-L-GRY", label: "L / Abu", price_idr: 329000, stock: 0, weight_grams: 400, dims: "40×30×20", is_preorder: true },
      { id: "v7", sku: "HFO-XL-GRY", label: "XL / Abu", price_idr: 329000, stock: 0, weight_grams: 410, dims: "41×31×20", is_preorder: true },
    ],
  },
  {
    id: "p4",
    name: "Celana Chino Slim Fit",
    sku: "CCS",
    category: "Pria / Bawahan / Celana",
    status: "active",
    slug: "celana-chino-slim-fit",
    description: "Chino stretch, slim fit.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v8", sku: "CCS-32-KHK", label: "32 / Khaki", price_idr: 279000, stock: 15, weight_grams: 350, dims: "34×26×4", is_preorder: false },
    ],
  },
  {
    id: "p5",
    name: "Jaket Bomber Denim",
    sku: "JBD",
    category: "Pria / Atasan",
    status: "draft",
    slug: "jaket-bomber-denim",
    description: "Bomber denim washed.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v9", sku: "JBD-M-BLU", label: "M / Biru", price_idr: 399000, stock: 6, weight_grams: 600, dims: "38×30×5", is_preorder: false },
    ],
  },
  {
    id: "p6",
    name: "Sandal Slide Karet",
    sku: "SSK",
    category: "Alas Kaki / Sandal",
    status: "active",
    slug: "sandal-slide-karet",
    description: "Sandal karet anti slip.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v10", sku: "SSK-42-BLK", label: "42 / Hitam", price_idr: 129000, stock: 22, weight_grams: 300, dims: "30×12×8", is_preorder: false },
    ],
  },
  {
    id: "p7",
    name: "Sepatu Sneakers Kanvas",
    sku: "SSN",
    category: "Alas Kaki / Sneakers",
    status: "active",
    slug: "sepatu-sneakers-kanvas",
    description: "Sneakers kanvas low-top.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v11", sku: "SSN-42-WHT", label: "42 / Putih", price_idr: 349000, stock: 9, weight_grams: 700, dims: "32×20×12", is_preorder: false },
    ],
  },
  {
    id: "p8",
    name: "Tas Selempang Kanvas",
    sku: "TSK",
    category: "Aksesoris / Tas",
    status: "active",
    slug: "tas-selempang-kanvas",
    description: "Tas selempang kanvas tebal.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v12", sku: "TSK-STD-OLV", label: "Standard / Olive", price_idr: 189000, stock: 27, weight_grams: 450, dims: "28×22×10", is_preorder: false },
    ],
  },
  {
    id: "p9",
    name: "Topi Baseball Cotton",
    sku: "TBC",
    category: "Aksesoris",
    status: "active",
    slug: "topi-baseball-cotton",
    description: "Topi baseball cotton twill.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v13", sku: "TBC-STD-BLK", label: "Standard / Hitam", price_idr: 89000, stock: 3, weight_grams: 100, dims: "20×20×12", is_preorder: false },
    ],
  },
  {
    id: "p10",
    name: "Jam Tangan Analog Klasik",
    sku: "JTA",
    category: "Aksesoris / Jam Tangan",
    status: "archived",
    slug: "jam-tangan-analog-klasik",
    description: "Jam analog tali kulit.",
    preorderEta: "",
    preorderQuota: "",
    variants: [
      { id: "v14", sku: "JTA-STD-BRN", label: "Standard / Coklat", price_idr: 459000, stock: 0, weight_grams: 120, dims: "12×9×6", is_preorder: false },
    ],
  },
];

export const INITIAL_MOVEMENTS: InventoryMovement[] = [
  { sku: "KPC-M-BLK", delta: 50, reason: "restock", actor: "Owner", when: "10 Agu, 09:12" },
  { sku: "KLL-M-PTH", delta: -2, reason: "sale", actor: "System", when: "10 Agu, 14:03" },
  { sku: "HFO-L-GRY", delta: 100, reason: "restock", actor: "Manager", when: "9 Agu, 11:40" },
  { sku: "TBC-STD-BLK", delta: -1, reason: "damage", actor: "Staff", when: "9 Agu, 16:22" },
  { sku: "SSN-42-WHT", delta: -4, reason: "sale", actor: "System", when: "8 Agu, 20:05" },
  { sku: "JTA-STD-BRN", delta: -1, reason: "correction", actor: "Owner", when: "7 Agu, 10:00" },
];

export const ORDERS: Order[] = [
  {
    id: "o1", order_number: "INV/20260810/0041", customer: "Dewi Anggraini", email: "dewi.a@gmail.com",
    status: "pending_payment", fulfillment: "ready", date: "10 Agu 2026", courier: "JNE REG", tracking: "",
    items: [{ name: "Kemeja Lengan Panjang Linen", variant: "M / Putih", sku: "KLL-M-PTH", qty: 1, price: 249000, subtotal: 249000 }],
    subtotal: 249000, discount: 0, shipping: 12000,
  },
  {
    id: "o2", order_number: "INV/20260810/0040", customer: "Bagas Pratama", email: "bagas.p@yahoo.com",
    status: "paid", fulfillment: "ready", date: "10 Agu 2026", courier: "SiCepat REG", tracking: "",
    items: [{ name: "Kaos Polos Combed 30s", variant: "L / Hitam", sku: "KPC-L-BLK", qty: 2, price: 99000, subtotal: 198000 }],
    subtotal: 198000, discount: 20000, shipping: 0,
  },
  {
    id: "o3", order_number: "INV/20260809/0039", customer: "Nadia Kusuma", email: "nadia.k@gmail.com",
    status: "waiting_stock", fulfillment: "preorder", date: "9 Agu 2026", courier: "-", tracking: "",
    items: [{ name: "Hoodie Fleece Oversize", variant: "L / Abu", sku: "HFO-L-GRY", qty: 1, price: 329000, subtotal: 329000 }],
    subtotal: 329000, discount: 0, shipping: 15000,
  },
  {
    id: "o4", order_number: "INV/20260809/0038", customer: "Rizal Fadillah", email: "rizal.f@gmail.com",
    status: "processing", fulfillment: "ready", date: "9 Agu 2026", courier: "J&T EZ", tracking: "",
    items: [{ name: "Celana Chino Slim Fit", variant: "32 / Khaki", sku: "CCS-32-KHK", qty: 1, price: 279000, subtotal: 279000 }],
    subtotal: 279000, discount: 0, shipping: 9000,
  },
  {
    id: "o5", order_number: "INV/20260808/0037", customer: "Sinta Wulandari", email: "sinta.w@gmail.com",
    status: "shipped", fulfillment: "ready", date: "8 Agu 2026", courier: "Anteraja", tracking: "ANT2608001",
    items: [{ name: "Tas Selempang Kanvas", variant: "Standard / Olive", sku: "TSK-STD-OLV", qty: 1, price: 189000, subtotal: 189000 }],
    subtotal: 189000, discount: 0, shipping: 11000,
  },
  {
    id: "o6", order_number: "INV/20260807/0036", customer: "Aditya Nugraha", email: "aditya.n@gmail.com",
    status: "delivered", fulfillment: "ready", date: "7 Agu 2026", courier: "JNE YES", tracking: "JNE7788221",
    items: [{ name: "Sandal Slide Karet", variant: "42 / Hitam", sku: "SSK-42-BLK", qty: 1, price: 129000, subtotal: 129000 }],
    subtotal: 129000, discount: 0, shipping: 10000,
  },
  {
    id: "o7", order_number: "INV/20260806/0035", customer: "Putri Amelia", email: "putri.a@gmail.com",
    status: "completed", fulfillment: "ready", date: "6 Agu 2026", courier: "GoSend", tracking: "GS445221",
    items: [{ name: "Sepatu Sneakers Kanvas", variant: "42 / Putih", sku: "SSN-42-WHT", qty: 1, price: 349000, subtotal: 349000 }],
    subtotal: 349000, discount: 30000, shipping: 0,
  },
  {
    id: "o8", order_number: "INV/20260805/0034", customer: "Fajar Ramadhan", email: "fajar.r@gmail.com",
    status: "cancelled", fulfillment: "ready", date: "5 Agu 2026", courier: "-", tracking: "",
    items: [{ name: "Topi Baseball Cotton", variant: "Standard / Hitam", sku: "TBC-STD-BLK", qty: 1, price: 89000, subtotal: 89000 }],
    subtotal: 89000, discount: 0, shipping: 9000,
  },
  {
    id: "o9", order_number: "INV/20260804/0033", customer: "Melati Sari", email: "melati.s@gmail.com",
    status: "refunded", fulfillment: "ready", date: "4 Agu 2026", courier: "JNE REG", tracking: "JNE7712009",
    items: [{ name: "Jam Tangan Analog Klasik", variant: "Standard / Coklat", sku: "JTA-STD-BRN", qty: 1, price: 459000, subtotal: 459000 }],
    subtotal: 459000, discount: 0, shipping: 13000, showRefund: true,
  },
  {
    id: "o10", order_number: "INV/20260803/0032", customer: "Hendra Wijaya", email: "hendra.w@gmail.com",
    status: "stock_shortfall", fulfillment: "ready", date: "3 Agu 2026", courier: "-", tracking: "",
    items: [{ name: "Jaket Bomber Denim", variant: "M / Biru", sku: "JBD-M-BLU", qty: 1, price: 399000, subtotal: 399000 }],
    subtotal: 399000, discount: 0, shipping: 14000, showRefund: true,
  },
];

export const PROMOTIONS: Promotion[] = [
  { name: "Gajian Sale", code: "GAJIAN20", type: "percentage", value: "20% (maks Rp150rb)", period: "25–31 Agu 2026", excludes_preorder: true, active: true },
  { name: "Diskon Member Baru", code: "WELCOME25K", type: "fixed_amount", value: "Rp 25.000", period: "Selalu aktif", excludes_preorder: true, active: true },
  { name: "Gratis Ongkir Weekend", code: null, type: "free_shipping", value: "Maks subsidi Rp20rb", period: "Setiap akhir pekan", excludes_preorder: false, active: true },
  { name: "Pre-Launch Hoodie", code: "HOODIEPO", type: "percentage", value: "10% (maks Rp50rb)", period: "1–15 Sep 2026", excludes_preorder: false, active: false },
  { name: "Flash Sale 9.9", code: "FS99", type: "percentage", value: "30% (maks Rp100rb)", period: "9 Sep 2026", excludes_preorder: true, active: false },
];

export const COURIERS: Courier[] = [
  { name: "JNE", active: true },
  { name: "J&T Express", active: true },
  { name: "SiCepat", active: true },
  { name: "Anteraja", active: true },
  { name: "GoSend (instant)", active: false },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  { name: "QRIS", active: true },
  { name: "GoPay", active: true },
  { name: "ShopeePay", active: true },
  { name: "Virtual Account BCA", active: true },
  { name: "Virtual Account BNI", active: true },
  { name: "Kartu Kredit", active: false },
];

export const TRANSACTIONS: Transaction[] = [
  { ref: "MID-88231", method: "QRIS", amount: 249000, status: "settled", webhook: "OK · 10 Agu 09:14" },
  { ref: "MID-88219", method: "VA BCA", amount: 329000, status: "pending", webhook: "Menunggu" },
  { ref: "MID-88201", method: "GoPay", amount: 279000, status: "settled", webhook: "OK · 9 Agu 15:02" },
  { ref: "MID-88188", method: "VA BNI", amount: 459000, status: "refunded", webhook: "OK · 4 Agu 10:30" },
  { ref: "MID-88177", method: "QRIS", amount: 89000, status: "expired", webhook: "OK · 5 Agu 22:00" },
];

export const ADMIN_USERS: AdminUserRow[] = [
  { name: "Sari Handayani", email: "sari@kalyaco.id", role: "Owner", twofa: "Aktif", lastLogin: "11 Agu, 08:02" },
  { name: "Yoga Prasetyo", email: "yoga@kalyaco.id", role: "Manager", twofa: "Nonaktif", lastLogin: "10 Agu, 19:40" },
  { name: "Indah Lestari", email: "indah@kalyaco.id", role: "Staff", twofa: "Nonaktif", lastLogin: "10 Agu, 17:15" },
  { name: "Bimo Saputra", email: "bimo@kalyaco.id", role: "Staff", twofa: "Nonaktif", lastLogin: "9 Agu, 21:00" },
];

export const INITIAL_SECTIONS: ThemeSection[] = [
  { type: "Hero", config: 'Gambar + CTA "Belanja Sekarang"', visible: true },
  { type: "Featured Collection", config: "New Arrival · grid 4 kolom", visible: true },
  { type: "Banner Grid", config: "3 banner promo", visible: true },
  { type: "Product Carousel", config: "Otomatis — terlaris", visible: true },
  { type: "Rich Text", config: "Cerita brand", visible: false },
  { type: "Testimonial", config: "4 kutipan pelanggan", visible: true },
];

export const REPORT_KPIS = [
  { label: "Omzet 30 Hari", value: fmtIDR(48200000) },
  { label: "Order Selesai", value: "214" },
  { label: "Rekap PPN Bulan Ini", value: fmtIDR(0) },
];

export const TOP_PRODUCTS = [
  { name: "Kaos Polos Combed 30s", sold: 88, revenue: fmtIDR(8712000) },
  { name: "Kemeja Lengan Panjang Linen", sold: 41, revenue: fmtIDR(10209000) },
  { name: "Sandal Slide Karet", sold: 37, revenue: fmtIDR(4773000) },
  { name: "Celana Chino Slim Fit", sold: 22, revenue: fmtIDR(6138000) },
  { name: "Tas Selempang Kanvas", sold: 19, revenue: fmtIDR(3591000) },
];

export const STATUS_META: Record<OrderStatus, [string, string]> = {
  pending_payment: ["Menunggu Bayar", "tag-outline"],
  paid: ["Dibayar", "tag-accent"],
  processing: ["Diproses", "tag-accent"],
  waiting_stock: ["Menunggu Stok (PO)", "tag-accent-2"],
  shipped: ["Dikirim", "tag-accent"],
  delivered: ["Diterima", "tag-accent"],
  completed: ["Selesai", "tag-neutral"],
  cancelled: ["Dibatalkan", "tag-outline"],
  refunded: ["Direfund", "tag-outline"],
  stock_shortfall: ["Stok Kurang", "tag-accent-2"],
};

export function orderTagInfo(status: OrderStatus): [string, string] {
  return STATUS_META[status] ?? [status, "tag-neutral"];
}

export function productStatusMeta(status: Product["status"]): [string, string] {
  if (status === "active") return ["Aktif", "tag-accent"];
  if (status === "draft") return ["Draft", "tag-outline"];
  return ["Diarsipkan", "tag-neutral"];
}
