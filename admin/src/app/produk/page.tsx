"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import { ImageSlot } from "@/components/image-slot";
import { fmtIDR } from "@/lib/format";
import {
  listProducts,
  createProduct,
  ApiRequestError,
  type ApiProductListItem,
  type ProductStatus,
} from "@/lib/api/products";
import { listCategories, flattenCategoryTree, type ApiCategory } from "@/lib/api/catalog";

const STATUS_META: Record<ProductStatus, [string, string]> = {
  active: ["Aktif", "tag-accent"],
  draft: ["Draft", "tag-neutral"],
  archived: ["Diarsipkan", "tag-outline"],
};

const PAGE_SIZE = 20;

type NewVariantForm = {
  sku: string;
  priceIdr: string;
  weightGrams: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
};

const emptyVariant: NewVariantForm = { sku: "", priceIdr: "", weightGrams: "", lengthCm: "", widthCm: "", heightCm: "" };

export default function ProductsListPage() {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<ApiProductListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const categoryTree = useMemo(() => flattenCategoryTree(categories), [categories]);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newVariant, setNewVariant] = useState<NewVariantForm>(emptyVariant);
  const [createError, setCreateError] = useState("");
  const [creating, setCreating] = useState(false);

  // Debounce pencarian teks supaya tidak fetch di tiap keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    setPage(1);
  }, [debouncedSearch, categoryId, status]);

  useEffect(() => {
    listCategories()
      .then((r) => setCategories(r.categories))
      .catch(() => {
        /* dropdown kategori opsional — biarkan kosong kalau gagal */
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    setLoading(true);
    setError("");
    listProducts({
      q: debouncedSearch || undefined,
      categoryId: categoryId !== "all" ? Number(categoryId) : undefined,
      status: status !== "all" ? (status as ProductStatus) : undefined,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((r) => {
        if (cancelled) return;
        setProducts(r.products);
        setTotal(r.total);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof ApiRequestError ? e.message : "Tidak bisa memuat daftar produk.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, categoryId, status, page]);

  const rows = useMemo(
    () =>
      products.map((p) => {
        const stocks = p.variants.map((v) => v.stockOnHand);
        const prices = p.variants.map((v) => v.priceIdr);
        const [statusLabel, statusTagClass] = STATUS_META[p.status];
        const priceRange =
          prices.length && Math.min(...prices) !== Math.max(...prices)
            ? `${fmtIDR(Math.min(...prices))}–${fmtIDR(Math.max(...prices))}`
            : fmtIDR(prices[0] ?? 0);
        return {
          ...p,
          statusLabel,
          statusTagClass,
          variantCount: p.variants.length,
          stockLabel: `${stocks.reduce((a, b) => a + b, 0)} unit`,
          priceRange,
          skuLabel: p.variants[0]?.sku ?? "-",
        };
      }),
    [products]
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function submitCreate() {
    setCreateError("");
    if (!newName.trim()) {
      setCreateError("Nama produk wajib diisi.");
      return;
    }
    const priceIdr = Number(newVariant.priceIdr);
    const weightGrams = Number(newVariant.weightGrams);
    const lengthCm = Number(newVariant.lengthCm);
    const widthCm = Number(newVariant.widthCm);
    const heightCm = Number(newVariant.heightCm);
    if (!newVariant.sku.trim() || !priceIdr || !weightGrams || !lengthCm || !widthCm || !heightCm) {
      setCreateError(
        "SKU, harga, berat, dan dimensi varian pertama wajib diisi dan lebih dari 0 (PRD §9.1 — berat volumetrik NOT NULL)."
      );
      return;
    }
    setCreating(true);
    try {
      const { product } = await createProduct({
        name: newName.trim(),
        categoryId: newCategoryId ? Number(newCategoryId) : null,
        status: "draft",
        variants: [
          {
            sku: newVariant.sku.trim(),
            priceIdr,
            weightGrams,
            lengthCm,
            widthCm,
            heightCm,
            isDefault: true,
          },
        ],
      });
      setShowCreate(false);
      setNewName("");
      setNewCategoryId("");
      setNewVariant(emptyVariant);
      router.push(`/produk/${product.id}`);
    } catch (err) {
      setCreateError(err instanceof ApiRequestError ? err.message : "Gagal membuat produk.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <PageHeader moduleId="products" />

      <div className="flex justify-between mb-4 gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          <input
            className="input w-[260px]"
            placeholder="Cari produk..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="input w-[200px]" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="all">Semua kategori</option>
            {categoryTree.map((c) => (
              <option key={c.id} value={c.id}>
                {"  ".repeat(c.depth)}
                {c.name}
              </option>
            ))}
          </select>
          <select className="input w-[160px]" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Semua status</option>
            <option value="draft">Draft</option>
            <option value="active">Aktif</option>
            <option value="archived">Diarsipkan</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary" disabled title="Belum tersedia">
            Impor CSV
          </button>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            + Produk Baru
          </button>
        </div>
      </div>

      {error && <div className="text-sm text-danger mb-3">{error}</div>}

      <div className="card p-0">
        <table className="table">
          <thead>
            <tr>
              <th></th>
              <th>Produk</th>
              <th>Kategori</th>
              <th>Status</th>
              <th className="text-right">Varian</th>
              <th className="text-right">Stok</th>
              <th className="text-right">Harga</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>
                  <ImageSlot label="Foto" className="w-10 h-10" />
                </td>
                <td>
                  <Link href={`/produk/${p.id}`}>{p.name}</Link>
                  <div className="text-xs text-muted">{p.skuLabel}</div>
                </td>
                <td>{p.category?.name ?? "-"}</td>
                <td>
                  <span className={`tag ${p.statusTagClass}`}>{p.statusLabel}</span>
                </td>
                <td className="text-right">{p.variantCount}</td>
                <td className="text-right tabular-nums">{p.stockLabel}</td>
                <td className="text-right tabular-nums">{p.priceRange}</td>
                <td>
                  <Link href={`/produk/${p.id}`} className="btn btn-ghost">
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center text-muted py-8">
                  Tidak ada produk yang cocok.
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan={8} className="text-center text-muted py-8">
                  Memuat...
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-4">
          <div className="text-xs text-muted">
            {total} produk &middot; Halaman {page} dari {totalPages}
          </div>
          <div className="flex gap-2">
            <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              &larr; Sebelumnya
            </button>
            <button className="btn btn-ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Berikutnya &rarr;
            </button>
          </div>
        </div>
      )}

      {showCreate && (
        <Dialog
          title="Produk Baru"
          onClose={() => {
            if (!creating) setShowCreate(false);
          }}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)} disabled={creating}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={submitCreate} disabled={creating}>
                {creating ? "Menyimpan..." : "Buat Produk"}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Nama Produk</label>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
            </div>
            <div className="field">
              <label>Kategori</label>
              <select className="input" value={newCategoryId} onChange={(e) => setNewCategoryId(e.target.value)}>
                <option value="">Tanpa kategori</option>
                {categoryTree.map((c) => (
                  <option key={c.id} value={c.id}>
                    {"  ".repeat(c.depth)}
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-muted -mb-1">
              Varian pertama — berat &amp; dimensi wajib diisi (PRD §9.1, dipakai kalkulasi ongkir volumetrik):
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>SKU</label>
                <input
                  className="input"
                  value={newVariant.sku}
                  onChange={(e) => setNewVariant((v) => ({ ...v, sku: e.target.value }))}
                />
              </div>
              <div className="field">
                <label>Harga (Rp)</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={newVariant.priceIdr}
                  onChange={(e) => setNewVariant((v) => ({ ...v, priceIdr: e.target.value.replace(/[^\d]/g, "") }))}
                />
              </div>
              <div className="field">
                <label>Berat (gram)</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={newVariant.weightGrams}
                  onChange={(e) => setNewVariant((v) => ({ ...v, weightGrams: e.target.value.replace(/[^\d]/g, "") }))}
                />
              </div>
              <div className="field">
                <label>Panjang (cm)</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={newVariant.lengthCm}
                  onChange={(e) => setNewVariant((v) => ({ ...v, lengthCm: e.target.value.replace(/[^\d]/g, "") }))}
                />
              </div>
              <div className="field">
                <label>Lebar (cm)</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={newVariant.widthCm}
                  onChange={(e) => setNewVariant((v) => ({ ...v, widthCm: e.target.value.replace(/[^\d]/g, "") }))}
                />
              </div>
              <div className="field">
                <label>Tinggi (cm)</label>
                <input
                  className="input"
                  inputMode="numeric"
                  value={newVariant.heightCm}
                  onChange={(e) => setNewVariant((v) => ({ ...v, heightCm: e.target.value.replace(/[^\d]/g, "") }))}
                />
              </div>
            </div>
            {createError && <div className="text-sm text-danger">{createError}</div>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
