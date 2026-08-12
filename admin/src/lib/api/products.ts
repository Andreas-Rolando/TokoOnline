// Client-side fetch helpers for the Produk module.
//
// Deliberately NOT added to src/lib/types.ts (other agents are editing that
// file concurrently) — these types mirror the Prisma camelCase shapes
// returned by admin/src/app/api/products/**, admin/src/app/api/variants/**
// verbatim, read straight from those route handlers.

export type ProductStatus = "draft" | "active" | "archived";
export type TaxClass = "standard" | "luxury" | "exempt";

export type ApiCategoryRef = {
  id: number;
  name: string;
  slug: string;
  parentId: number | null;
};

export type ApiVariantSummary = {
  id: number;
  sku: string;
  priceIdr: number;
  stockOnHand: number;
  isActive: boolean;
};

export type ApiProductImage = {
  id: number;
  productId: number;
  variantId: number | null;
  storageKey: string;
  alt: string;
  position: number;
};

export type ApiProductListItem = {
  id: number;
  name: string;
  slug: string;
  descriptionHtml: string | null;
  categoryId: number | null;
  status: ProductStatus;
  taxClass: TaxClass;
  seoTitle: string | null;
  seoDescription: string | null;
  createdAt: string;
  updatedAt: string;
  category: ApiCategoryRef | null;
  variants: ApiVariantSummary[];
  images: ApiProductImage[];
};

export type ApiProductOptionValue = { id: number; optionId: number; value: string; position: number };
export type ApiProductOption = {
  id: number;
  productId: number;
  name: string;
  position: number;
  values: ApiProductOptionValue[];
};

export type ApiVariant = {
  id: number;
  productId: number;
  sku: string;
  priceIdr: number;
  compareAtPriceIdr: number | null;
  costIdr: number | null;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  barcode: string | null;
  isPreorder: boolean;
  preorderEtaDate: string | null;
  preorderQuota: number | null;
  isDefault: boolean;
  isActive: boolean;
  stockOnHand: number;
  optionValues: { variantId: number; optionValueId: number; optionValue: ApiProductOptionValue }[];
};

export type ApiCollectionLink = {
  collectionId: number;
  productId: number;
  position: number;
  collection: { id: number; name: string; slug: string; type: "manual" | "rule" };
};

export type ApiProductDetail = Omit<ApiProductListItem, "variants"> & {
  options: ApiProductOption[];
  variants: ApiVariant[];
  collectionLinks: ApiCollectionLink[];
};

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiRequestError";
  }
}

async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiRequestError(res.status, typeof data.error === "string" ? data.error : "Terjadi kesalahan, coba lagi.");
  }
  return data as T;
}

export function listProducts(params: {
  status?: ProductStatus;
  categoryId?: number;
  q?: string;
  page?: number;
  pageSize?: number;
}) {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.categoryId) search.set("categoryId", String(params.categoryId));
  if (params.q) search.set("q", params.q);
  if (params.page) search.set("page", String(params.page));
  if (params.pageSize) search.set("pageSize", String(params.pageSize));
  const qs = search.toString();
  return apiFetch<{ products: ApiProductListItem[]; total: number; page: number; pageSize: number }>(
    `/api/products${qs ? `?${qs}` : ""}`
  );
}

export function getProduct(id: number | string) {
  return apiFetch<{ product: ApiProductDetail }>(`/api/products/${id}`);
}

/** Body wajib untuk POST /api/products/[id]/variants — sama dengan aturan NOT NULL §9.1. */
export type VariantCreateInput = {
  sku: string;
  priceIdr: number;
  compareAtPriceIdr?: number | null;
  costIdr?: number | null;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  barcode?: string | null;
  isPreorder?: boolean;
  preorderEtaDate?: string | null;
  preorderQuota?: number | null;
  isDefault?: boolean;
  optionValueIds?: number[];
};

export function createProduct(body: {
  name: string;
  slug?: string;
  descriptionHtml?: string;
  categoryId?: number | null;
  status?: ProductStatus;
  taxClass?: TaxClass;
  seoTitle?: string;
  seoDescription?: string;
  options?: { name: string; values: string[] }[];
  variants: (Omit<VariantCreateInput, "optionValueIds"> & { optionValues?: string[] })[];
}) {
  return apiFetch<{ product: ApiProductDetail }>("/api/products", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateProduct(
  id: number | string,
  body: Partial<{
    name: string;
    slug: string;
    descriptionHtml: string | null;
    categoryId: number | null;
    status: ProductStatus;
    taxClass: TaxClass;
    seoTitle: string | null;
    seoDescription: string | null;
  }>
) {
  return apiFetch<{ product: ApiProductListItem }>(`/api/products/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/** §15.5 — server mengarsipkan (archived: true) kalau produk pernah dipesan, hard-delete kalau belum. */
export function deleteProduct(id: number | string) {
  return apiFetch<{ ok: true; archived: boolean; product?: ApiProductListItem }>(`/api/products/${id}`, {
    method: "DELETE",
  });
}

export function createVariant(productId: number | string, body: VariantCreateInput) {
  return apiFetch<{ variant: ApiVariant }>(`/api/products/${productId}/variants`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export type VariantUpdateInput = Partial<{
  priceIdr: number;
  compareAtPriceIdr: number | null;
  costIdr: number | null;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  barcode: string | null;
  isPreorder: boolean;
  preorderEtaDate: string | null;
  preorderQuota: number | null;
  isDefault: boolean;
  isActive: boolean;
}>;

export function updateVariant(id: number | string, body: VariantUpdateInput) {
  return apiFetch<{ variant: ApiVariant }>(`/api/variants/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/** §15.5 — kalau varian pernah dipesan, server menonaktifkan (archived: true) alih-alih hapus. */
export function deleteVariant(id: number | string) {
  return apiFetch<{ ok: true; archived: boolean; variant?: ApiVariant }>(`/api/variants/${id}`, {
    method: "DELETE",
  });
}
