// Client-side fetch helpers for the Kategori & Collection module.
//
// Deliberately NOT added to src/lib/types.ts (other agents are editing that
// file concurrently) — these types mirror the Prisma camelCase shapes
// returned by admin/src/app/api/categories/**, admin/src/app/api/collections/**.

export type ApiCategory = {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  position: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { products: number; children: number };
};

export type CollectionType = "manual" | "rule";

export type ApiCollection = {
  id: number;
  name: string;
  slug: string;
  type: CollectionType;
  ruleJson: Record<string, unknown> | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  _count: { products: number };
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

export function listCategories() {
  return apiFetch<{ categories: ApiCategory[] }>("/api/categories");
}

export function createCategory(body: { name: string; slug?: string; parentId?: number | null; position?: number }) {
  return apiFetch<{ category: ApiCategory }>("/api/categories", { method: "POST", body: JSON.stringify(body) });
}

export function updateCategory(
  id: number,
  body: Partial<{ name: string; slug: string; parentId: number | null; position: number; isActive: boolean }>
) {
  return apiFetch<{ category: ApiCategory }>(`/api/categories/${id}`, { method: "PATCH", body: JSON.stringify(body) });
}

export function deleteCategory(id: number) {
  return apiFetch<{ ok: true }>(`/api/categories/${id}`, { method: "DELETE" });
}

export function listCollections() {
  return apiFetch<{ collections: ApiCollection[] }>("/api/collections");
}

export function createCollection(body: {
  name: string;
  slug?: string;
  type?: CollectionType;
  ruleJson?: Record<string, unknown> | null;
  position?: number;
}) {
  return apiFetch<{ collection: ApiCollection }>("/api/collections", { method: "POST", body: JSON.stringify(body) });
}

export function updateCollection(
  id: number,
  body: Partial<{
    name: string;
    slug: string;
    type: CollectionType;
    ruleJson: Record<string, unknown> | null;
    position: number;
    productIds: number[];
  }>
) {
  return apiFetch<{ collection: ApiCollection }>(`/api/collections/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function deleteCollection(id: number) {
  return apiFetch<{ ok: true }>(`/api/collections/${id}`, { method: "DELETE" });
}

export type CategoryTreeNode = ApiCategory & { depth: number };

/** Susun daftar kategori flat (parent_id) jadi urutan tree (induk lalu anak), dengan depth untuk indentasi UI. */
export function flattenCategoryTree(categories: ApiCategory[]): CategoryTreeNode[] {
  const byParent = new Map<number | null, ApiCategory[]>();
  for (const c of categories) {
    const key = c.parentId;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(c);
  }
  for (const list of byParent.values()) {
    list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  }

  const result: CategoryTreeNode[] = [];
  function walk(parentId: number | null, depth: number) {
    for (const c of byParent.get(parentId) ?? []) {
      result.push({ ...c, depth });
      walk(c.id, depth + 1);
    }
  }
  walk(null, 0);
  return result;
}
