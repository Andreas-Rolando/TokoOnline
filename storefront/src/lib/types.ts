// Shapes mirrored from the JSON returned by storefront/src/app/api/** (Prisma models,
// camelCase field names — e.g. `priceIdr`, `stockOnHand` — with Date fields as ISO strings
// since they cross a JSON boundary). Kept local instead of importing @ndooo/db's generated
// types so client components never risk pulling the Prisma runtime into the browser bundle.

export type ApiCategory = {
  id: number;
  name: string;
  slug: string;
  parentId: number | null;
};

export type ApiImage = {
  id: number;
  productId: number;
  variantId: number | null;
  storageKey: string;
  alt: string;
  position: number;
};

export type ApiOptionValue = {
  id: number;
  optionId: number;
  value: string;
  position: number;
};

export type ApiOption = {
  id: number;
  productId: number;
  name: string;
  position: number;
  values: ApiOptionValue[];
};

export type ApiVariant = {
  id: number;
  productId: number;
  sku: string;
  priceIdr: number;
  compareAtPriceIdr: number | null;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  isPreorder: boolean;
  preorderEtaDate: string | null;
  preorderQuota: number | null;
  isDefault: boolean;
  isActive: boolean;
  stockOnHand: number;
};

// Variant shape returned by GET /api/products/[slug] — includes the option-value links
// (generic variant axis per PRD §3.1, e.g. "Ukuran"/"Warna") and ledger-computed stock.
export type ApiVariantDetail = ApiVariant & {
  optionValues: { optionValue: ApiOptionValue }[];
  images: ApiImage[];
  availableStock: number;
};

export type ApiProductListItem = {
  id: number;
  slug: string;
  name: string;
  descriptionHtml: string | null;
  createdAt: string;
  category: ApiCategory | null;
  variants: ApiVariant[];
  images: ApiImage[];
};

export type ApiReview = {
  id: number;
  productId: number;
  rating: number;
  body: string | null;
  status: string;
  createdAt: string;
};

export type ApiProductDetail = {
  id: number;
  slug: string;
  name: string;
  descriptionHtml: string | null;
  createdAt: string;
  category: ApiCategory | null;
  options: ApiOption[];
  variants: ApiVariantDetail[];
  images: ApiImage[];
  reviews: ApiReview[];
  avgRating: number | null;
  reviewCount: number;
};

export type BadgeLabel = "New" | "Sale" | "Pre-Order";

// Normalized view-model for cards/listing grids, derived from ApiProductListItem so
// ProductCard/ListingClient don't need to know Prisma field names or aggregate across variants.
export type CatalogProduct = {
  id: number;
  slug: string;
  name: string;
  categoryName: string;
  imageKey: string | null;
  priceIdr: number;
  compareAtPriceIdr: number | null;
  isPreorder: boolean;
  isNew: boolean;
  totalStock: number;
  minStock: number;
};

// Cart — keyed by Variant.id (the real SKU-level identity), per PRD §3.1, not the old
// mock's {productId,size,color}. Display fields are a client-side snapshot captured at
// add-to-cart time so cart/checkout can render instantly without a refetch; POST
// /api/cart/quote remains the source of truth for actual money math (PRD §8.3).
export type CartItemMeta = {
  productSlug: string;
  productName: string;
  variantLabel: string;
  sku: string;
  imageKey: string | null;
  unitPriceIdr: number;
  compareAtPriceIdr: number | null;
  isPreorder: boolean;
  preorderEtaDate: string | null;
};

export type CartItem = CartItemMeta & {
  variantId: number;
  qty: number;
};

// POST /api/cart/quote response shapes (see @ndooo/core's CheckoutTotals).
export type QuoteLine = {
  productId: number;
  variantId: number;
  sku: string;
  productName: string;
  variantLabel: string;
  unitPriceIdr: number;
  qty: number;
  isPreorder: boolean;
  taxClass: string;
  lineSubtotalIdr: number;
  lineDiscountIdr: number;
  lineTaxIdr: number;
  lineTotalIdr: number;
};

export type QuoteTotals = {
  lines: QuoteLine[];
  subtotalIdr: number;
  discountIdr: number;
  taxIdr: number;
  shippingIdr: number;
  shippingSubsidyIdr: number;
  grandTotalIdr: number;
};

export type QuotePromoInfo =
  | { code: string; discountIdr: number; shippingSubsidyIdr: number }
  | { code: string; error: string }
  | null;

// POST /api/shipping/rates response item (see @ndooo/core ShippingProviders.ShippingRate).
export type ShippingRate = {
  courierCode: string;
  courierName: string;
  serviceCode: string;
  serviceName: string;
  costIdr: number;
  etaText: string;
};

// GET /api/orders/track response (Order + relations).
export type TrackedOrderItem = {
  id: number;
  productName: string;
  variantLabel: string;
  sku: string;
  unitPriceIdr: number;
  qty: number;
  lineTotalIdr: number;
  isPreorder: boolean;
};

export type TrackedOrderStatusLog = {
  id: number;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
};

export type TrackedShipment = {
  id: number;
  courierCode: string;
  serviceName: string;
  trackingNumber: string | null;
  status: string;
  shippedAt: string | null;
  deliveredAt: string | null;
};

export type TrackedPayment = {
  method: string;
  status: string;
  paidAt: string | null;
};

export type TrackedOrder = {
  id: number;
  orderNumber: string;
  status: string;
  fulfillmentType: string;
  subtotalIdr: number;
  discountIdr: number;
  shippingIdr: number;
  taxIdr: number;
  grandTotalIdr: number;
  shippingAddressJson: {
    recipientName: string;
    phone: string;
    province: string;
    city: string;
    district: string;
    postalCode: string;
    addressLine: string;
  };
  preorderEtaDate: string | null;
  placedAt: string;
  items: TrackedOrderItem[];
  statusLogs: TrackedOrderStatusLog[];
  shipments: TrackedShipment[];
  payments: TrackedPayment[];
};
