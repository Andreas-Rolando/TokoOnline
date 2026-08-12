"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listCollections,
  createCollection,
  updateCollection,
  deleteCollection,
  flattenCategoryTree,
  ApiRequestError,
  type ApiCategory,
  type ApiCollection,
  type CollectionType,
} from "@/lib/api/catalog";

type CategoryDialogState = {
  mode: "create" | "edit";
  id?: number;
  name: string;
  slug: string;
  parentId: string;
};

type CollectionDialogState = {
  mode: "create" | "edit";
  id?: number;
  name: string;
  slug: string;
  type: CollectionType;
  ruleJson: string;
};

const emptyCategoryDialog: CategoryDialogState = { mode: "create", name: "", slug: "", parentId: "" };
const emptyCollectionDialog: CollectionDialogState = {
  mode: "create",
  name: "",
  slug: "",
  type: "manual",
  ruleJson: "",
};

export default function CatalogPage() {
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  const [collections, setCollections] = useState<ApiCollection[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(true);
  const [collectionsError, setCollectionsError] = useState("");

  const categoryTree = useMemo(() => flattenCategoryTree(categories), [categories]);

  const [catDialog, setCatDialog] = useState<CategoryDialogState | null>(null);
  const [catSaving, setCatSaving] = useState(false);
  const [catError, setCatError] = useState("");

  const [colDialog, setColDialog] = useState<CollectionDialogState | null>(null);
  const [colSaving, setColSaving] = useState(false);
  const [colError, setColError] = useState("");

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError("");
    try {
      const { categories: rows } = await listCategories();
      setCategories(rows);
    } catch (err) {
      setCategoriesError(err instanceof ApiRequestError ? err.message : "Tidak bisa memuat kategori.");
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const loadCollections = useCallback(async () => {
    setCollectionsLoading(true);
    setCollectionsError("");
    try {
      const { collections: rows } = await listCollections();
      setCollections(rows);
    } catch (err) {
      setCollectionsError(err instanceof ApiRequestError ? err.message : "Tidak bisa memuat collection.");
    } finally {
      setCollectionsLoading(false);
    }
  }, []);

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    loadCategories();
    loadCollections();
  }, [loadCategories, loadCollections]);

  async function submitCategory() {
    if (!catDialog) return;
    setCatError("");
    if (!catDialog.name.trim()) {
      setCatError("Nama kategori wajib diisi.");
      return;
    }
    setCatSaving(true);
    try {
      const parentId = catDialog.parentId ? Number(catDialog.parentId) : null;
      if (catDialog.mode === "create") {
        await createCategory({ name: catDialog.name.trim(), slug: catDialog.slug.trim() || undefined, parentId });
      } else if (catDialog.id) {
        await updateCategory(catDialog.id, {
          name: catDialog.name.trim(),
          slug: catDialog.slug.trim() || undefined,
          parentId,
        });
      }
      setCatDialog(null);
      await loadCategories();
    } catch (err) {
      setCatError(err instanceof ApiRequestError ? err.message : "Gagal menyimpan kategori.");
    } finally {
      setCatSaving(false);
    }
  }

  async function handleDeleteCategory(c: ApiCategory) {
    const warn =
      c._count.children > 0 || c._count.products > 0
        ? `Kategori ini punya ${c._count.children} sub-kategori dan ${c._count.products} produk — semuanya akan pindah ke "Tanpa kategori". `
        : "";
    if (!window.confirm(`${warn}Hapus kategori "${c.name}"?`)) return;
    try {
      await deleteCategory(c.id);
      await loadCategories();
    } catch (err) {
      setCategoriesError(err instanceof ApiRequestError ? err.message : "Gagal menghapus kategori.");
    }
  }

  async function submitCollection() {
    if (!colDialog) return;
    setColError("");
    if (!colDialog.name.trim()) {
      setColError("Nama collection wajib diisi.");
      return;
    }
    let ruleJson: Record<string, unknown> | null = null;
    if (colDialog.type === "rule") {
      const raw = colDialog.ruleJson.trim();
      if (!raw) {
        setColError("Collection tipe rule butuh rule_json (mis. kriteria kategori/harga).");
        return;
      }
      try {
        ruleJson = JSON.parse(raw);
      } catch {
        setColError("rule_json bukan JSON yang valid.");
        return;
      }
    }
    setColSaving(true);
    try {
      if (colDialog.mode === "create") {
        await createCollection({
          name: colDialog.name.trim(),
          slug: colDialog.slug.trim() || undefined,
          type: colDialog.type,
          ruleJson,
        });
      } else if (colDialog.id) {
        await updateCollection(colDialog.id, {
          name: colDialog.name.trim(),
          slug: colDialog.slug.trim() || undefined,
          type: colDialog.type,
          ruleJson: colDialog.type === "rule" ? ruleJson : null,
        });
      }
      setColDialog(null);
      await loadCollections();
    } catch (err) {
      setColError(err instanceof ApiRequestError ? err.message : "Gagal menyimpan collection.");
    } finally {
      setColSaving(false);
    }
  }

  async function handleDeleteCollection(c: ApiCollection) {
    if (!window.confirm(`Hapus collection "${c.name}"? Produk di dalamnya tidak ikut terhapus.`)) return;
    try {
      await deleteCollection(c.id);
      await loadCollections();
    } catch (err) {
      setCollectionsError(err instanceof ApiRequestError ? err.message : "Gagal menghapus collection.");
    }
  }

  return (
    <div>
      <PageHeader moduleId="catalog" />

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="card-title mb-3.5">Pohon Kategori</div>
          {categoriesError && <div className="text-sm text-danger mb-2">{categoriesError}</div>}
          {categoriesLoading && <div className="text-sm text-muted py-4">Memuat...</div>}
          {!categoriesLoading &&
            categoryTree.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between py-2 border-b border-divider text-sm last:border-b-0 gap-2"
                style={{ paddingLeft: c.depth * 20 }}
              >
                <span>{c.name}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-muted">{c._count.products} produk</span>
                  <button
                    className="btn btn-ghost"
                    style={{ minHeight: 26, padding: "2px 8px" }}
                    onClick={() =>
                      setCatDialog({
                        mode: "edit",
                        id: c.id,
                        name: c.name,
                        slug: c.slug,
                        parentId: c.parentId ? String(c.parentId) : "",
                      })
                    }
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-ghost text-danger"
                    style={{ minHeight: 26, padding: "2px 8px" }}
                    onClick={() => handleDeleteCategory(c)}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          {!categoriesLoading && categoryTree.length === 0 && (
            <div className="text-sm text-muted py-4">Belum ada kategori.</div>
          )}
          <button className="btn btn-secondary mt-3.5" onClick={() => setCatDialog(emptyCategoryDialog)}>
            + Kategori
          </button>
        </div>

        <div className="card">
          <div className="card-title mb-3.5">Collection</div>
          {collectionsError && <div className="text-sm text-danger mb-2">{collectionsError}</div>}
          {collectionsLoading && <div className="text-sm text-muted py-4">Memuat...</div>}
          {!collectionsLoading &&
            collections.map((c) => (
              <div key={c.id} className="py-2.5 border-b border-divider last:border-b-0">
                <div className="flex justify-between items-baseline gap-2">
                  <strong>{c.name}</strong>
                  <span className={`tag ${c.type === "manual" ? "tag-neutral" : "tag-accent"}`}>
                    {c.type === "manual" ? "Manual" : "Rule"}
                  </span>
                </div>
                <div className="text-xs text-muted mt-0.5">
                  {c.type === "manual"
                    ? `${c._count.products} produk`
                    : c.ruleJson
                      ? JSON.stringify(c.ruleJson)
                      : "Belum ada aturan"}
                </div>
                <div className="flex gap-2 mt-1.5">
                  <button
                    className="btn btn-ghost"
                    style={{ minHeight: 26, padding: "2px 8px" }}
                    onClick={() =>
                      setColDialog({
                        mode: "edit",
                        id: c.id,
                        name: c.name,
                        slug: c.slug,
                        type: c.type,
                        ruleJson: c.ruleJson ? JSON.stringify(c.ruleJson, null, 2) : "",
                      })
                    }
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-ghost text-danger"
                    style={{ minHeight: 26, padding: "2px 8px" }}
                    onClick={() => handleDeleteCollection(c)}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          {!collectionsLoading && collections.length === 0 && (
            <div className="text-sm text-muted py-4">Belum ada collection.</div>
          )}
          <button className="btn btn-secondary mt-3.5" onClick={() => setColDialog(emptyCollectionDialog)}>
            + Collection
          </button>
          <div className="text-xs text-muted mt-2.5">
            Keanggotaan produk collection manual dikelola dari halaman detail produk (belum ada endpoint untuk
            membaca keanggotaan collection saat ini, jadi editor massal di sini sengaja belum dibuat — lihat catatan
            di laporan agent).
          </div>
        </div>
      </div>

      {catDialog && (
        <Dialog
          title={catDialog.mode === "create" ? "Kategori Baru" : `Edit Kategori — ${catDialog.name}`}
          onClose={() => {
            if (!catSaving) setCatDialog(null);
          }}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setCatDialog(null)} disabled={catSaving}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={submitCategory} disabled={catSaving}>
                {catSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Nama</label>
              <input
                className="input"
                value={catDialog.name}
                onChange={(e) => setCatDialog({ ...catDialog, name: e.target.value })}
                autoFocus
              />
            </div>
            <div className="field">
              <label>Slug (opsional)</label>
              <input
                className="input"
                value={catDialog.slug}
                onChange={(e) => setCatDialog({ ...catDialog, slug: e.target.value })}
                placeholder="dari nama kalau kosong"
              />
            </div>
            <div className="field">
              <label>Induk Kategori</label>
              <select
                className="input"
                value={catDialog.parentId}
                onChange={(e) => setCatDialog({ ...catDialog, parentId: e.target.value })}
              >
                <option value="">Kategori utama (tanpa induk)</option>
                {categoryTree
                  .filter((c) => c.id !== catDialog.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {"  ".repeat(c.depth)}
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            {catError && <div className="text-sm text-danger">{catError}</div>}
          </div>
        </Dialog>
      )}

      {colDialog && (
        <Dialog
          title={colDialog.mode === "create" ? "Collection Baru" : `Edit Collection — ${colDialog.name}`}
          onClose={() => {
            if (!colSaving) setColDialog(null);
          }}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setColDialog(null)} disabled={colSaving}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={submitCollection} disabled={colSaving}>
                {colSaving ? "Menyimpan..." : "Simpan"}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Nama</label>
              <input
                className="input"
                value={colDialog.name}
                onChange={(e) => setColDialog({ ...colDialog, name: e.target.value })}
                autoFocus
              />
            </div>
            <div className="field">
              <label>Slug (opsional)</label>
              <input
                className="input"
                value={colDialog.slug}
                onChange={(e) => setColDialog({ ...colDialog, slug: e.target.value })}
                placeholder="dari nama kalau kosong"
              />
            </div>
            <div className="field">
              <label>Tipe</label>
              <select
                className="input"
                value={colDialog.type}
                onChange={(e) => setColDialog({ ...colDialog, type: e.target.value as CollectionType })}
              >
                <option value="manual">Manual — produk dipilih satu per satu</option>
                <option value="rule">Rule — otomatis dari kriteria</option>
              </select>
            </div>
            {colDialog.type === "rule" && (
              <div className="field">
                <label>rule_json</label>
                <textarea
                  className="input"
                  rows={5}
                  placeholder='{"categoryId": 3, "maxPriceIdr": 200000}'
                  value={colDialog.ruleJson}
                  onChange={(e) => setColDialog({ ...colDialog, ruleJson: e.target.value })}
                />
              </div>
            )}
            {colError && <div className="text-sm text-danger">{colError}</div>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
