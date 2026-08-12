"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRole } from "@/lib/role-context";
import { fmtIDR } from "@/lib/format";
import { Dialog } from "./dialog";
import { ImageSlot } from "./image-slot";
import {
  getProduct,
  updateProduct,
  deleteProduct,
  createVariant,
  updateVariant,
  deleteVariant,
  ApiRequestError,
  type ApiProductDetail,
  type ApiVariant,
  type ProductStatus,
  type TaxClass,
  type VariantUpdateInput,
} from "@/lib/api/products";
import { listCategories, flattenCategoryTree, type ApiCategory } from "@/lib/api/catalog";

const STATUS_OPTIONS: { value: ProductStatus; label: string }[] = [
  { value: "active", label: "Aktif" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Diarsipkan" },
];

const TAX_CLASS_OPTIONS: { value: TaxClass; label: string }[] = [
  { value: "standard", label: "standard (efektif 11%)" },
  { value: "luxury", label: "luxury (12% penuh)" },
  { value: "exempt", label: "exempt (0%)" },
];

type VariantEdit = {
  id: number;
  sku: string;
  optionsLabel: string;
  priceIdr: string;
  weightGrams: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  stockOnHand: number;
  isPreorder: boolean;
  preorderEtaDate: string; // yyyy-mm-dd, cocok dengan <input type="date">
  preorderQuota: string;
  isActive: boolean;
  saving: boolean;
  error: string;
};

type OriginalVariant = {
  priceIdr: number;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  isPreorder: boolean;
  preorderEtaDate: string | null;
  preorderQuota: number | null;
};

function toDateInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

function toVariantEdit(v: ApiVariant): VariantEdit {
  return {
    id: v.id,
    sku: v.sku,
    optionsLabel: v.optionValues.map((ov) => ov.optionValue.value).join(" / "),
    priceIdr: String(v.priceIdr),
    weightGrams: v.weightGrams ? String(v.weightGrams) : "",
    lengthCm: v.lengthCm ? String(v.lengthCm) : "",
    widthCm: v.widthCm ? String(v.widthCm) : "",
    heightCm: v.heightCm ? String(v.heightCm) : "",
    stockOnHand: v.stockOnHand,
    isPreorder: v.isPreorder,
    preorderEtaDate: toDateInputValue(v.preorderEtaDate),
    preorderQuota: v.preorderQuota != null ? String(v.preorderQuota) : "",
    isActive: v.isActive,
    saving: false,
    error: "",
  };
}

function toOriginalVariant(v: ApiVariant): OriginalVariant {
  return {
    priceIdr: v.priceIdr,
    weightGrams: v.weightGrams,
    lengthCm: v.lengthCm,
    widthCm: v.widthCm,
    heightCm: v.heightCm,
    isPreorder: v.isPreorder,
    preorderEtaDate: v.preorderEtaDate,
    preorderQuota: v.preorderQuota,
  };
}

function buildVariantPatch(edit: VariantEdit, orig: OriginalVariant, canEditPrice: boolean): VariantUpdateInput {
  const patch: VariantUpdateInput = {};
  const priceIdr = Number(edit.priceIdr) || 0;
  if (canEditPrice && priceIdr !== orig.priceIdr) patch.priceIdr = priceIdr;
  const weightGrams = Number(edit.weightGrams) || 0;
  if (weightGrams !== orig.weightGrams) patch.weightGrams = weightGrams;
  const lengthCm = Number(edit.lengthCm) || 0;
  if (lengthCm !== orig.lengthCm) patch.lengthCm = lengthCm;
  const widthCm = Number(edit.widthCm) || 0;
  if (widthCm !== orig.widthCm) patch.widthCm = widthCm;
  const heightCm = Number(edit.heightCm) || 0;
  if (heightCm !== orig.heightCm) patch.heightCm = heightCm;
  if (edit.isPreorder !== orig.isPreorder) patch.isPreorder = edit.isPreorder;
  const eta = edit.isPreorder && edit.preorderEtaDate ? new Date(`${edit.preorderEtaDate}T00:00:00.000Z`).toISOString() : null;
  if (eta !== orig.preorderEtaDate) patch.preorderEtaDate = eta;
  const quota = edit.isPreorder && edit.preorderQuota ? Number(edit.preorderQuota) : null;
  if (quota !== orig.preorderQuota) patch.preorderQuota = quota;
  return patch;
}

const emptyNewVariant = { sku: "", priceIdr: "", weightGrams: "", lengthCm: "", widthCm: "", heightCm: "", barcode: "" };

export function ProductDetailClient({ productId }: { productId: string }) {
  const { role } = useRole();
  const router = useRouter();
  const isStaff = role === "staff";

  const [product, setProduct] = useState<ApiProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const categoryTree = useMemo(() => flattenCategoryTree(categories), [categories]);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState<ProductStatus>("draft");
  const [slug, setSlug] = useState("");
  const [taxClass, setTaxClass] = useState<TaxClass>("standard");
  const [descriptionHtml, setDescriptionHtml] = useState("");

  const [productOriginal, setProductOriginal] = useState<{
    name: string;
    categoryId: string;
    status: ProductStatus;
    slug: string;
    taxClass: TaxClass;
    descriptionHtml: string;
  } | null>(null);

  const [variants, setVariants] = useState<VariantEdit[]>([]);
  const [originalVariants, setOriginalVariants] = useState<Record<number, OriginalVariant>>({});

  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState("");
  const [saveError, setSaveError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [showAddVariant, setShowAddVariant] = useState(false);
  const [newVariant, setNewVariant] = useState(emptyNewVariant);
  const [newVariantOptionValues, setNewVariantOptionValues] = useState<Record<number, number>>({});
  const [addVariantError, setAddVariantError] = useState("");
  const [addingVariant, setAddingVariant] = useState(false);

  const applyProduct = useCallback((p: ApiProductDetail) => {
    setProduct(p);
    setName(p.name);
    setCategoryId(p.categoryId ? String(p.categoryId) : "");
    setStatus(p.status);
    setSlug(p.slug);
    setTaxClass(p.taxClass);
    setDescriptionHtml(p.descriptionHtml ?? "");
    setProductOriginal({
      name: p.name,
      categoryId: p.categoryId ? String(p.categoryId) : "",
      status: p.status,
      slug: p.slug,
      taxClass: p.taxClass,
      descriptionHtml: p.descriptionHtml ?? "",
    });
    setVariants(p.variants.map(toVariantEdit));
    setOriginalVariants(Object.fromEntries(p.variants.map((v) => [v.id, toOriginalVariant(v)])));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { product: p } = await getProduct(productId);
      applyProduct(p);
    } catch (err) {
      setLoadError(
        err instanceof ApiRequestError && err.status === 404
          ? "Produk tidak ditemukan."
          : err instanceof ApiRequestError
            ? err.message
            : "Tidak bisa memuat produk."
      );
    } finally {
      setLoading(false);
    }
  }, [productId, applyProduct]);

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    load();
  }, [load]);

  useEffect(() => {
    listCategories()
      .then((r) => setCategories(r.categories))
      .catch(() => {});
  }, []);

  function updateVariantField<K extends keyof VariantEdit>(id: number, key: K, value: VariantEdit[K]) {
    setVariants((cur) => cur.map((v) => (v.id === id ? { ...v, [key]: value } : v)));
  }

  async function handleSaveAll() {
    setSaving(true);
    setSavedNote("");
    setSaveError("");
    const errors: string[] = [];
    try {
      if (productOriginal) {
        const patch: Parameters<typeof updateProduct>[1] = {};
        if (name !== productOriginal.name) patch.name = name;
        if (slug !== productOriginal.slug) patch.slug = slug;
        const catId = categoryId ? Number(categoryId) : null;
        const origCatId = productOriginal.categoryId ? Number(productOriginal.categoryId) : null;
        if (catId !== origCatId) patch.categoryId = catId;
        if (status !== productOriginal.status) patch.status = status;
        if (!isStaff && taxClass !== productOriginal.taxClass) patch.taxClass = taxClass;
        if (descriptionHtml !== productOriginal.descriptionHtml) patch.descriptionHtml = descriptionHtml;
        if (Object.keys(patch).length > 0) {
          await updateProduct(productId, patch);
        }
      }

      for (const v of variants) {
        const orig = originalVariants[v.id];
        if (!orig) continue;
        const patch = buildVariantPatch(v, orig, !isStaff);
        if (Object.keys(patch).length === 0) continue;
        try {
          await updateVariant(v.id, patch);
        } catch (err) {
          errors.push(`${v.sku}: ${err instanceof ApiRequestError ? err.message : "Gagal menyimpan."}`);
        }
      }

      await load();

      if (errors.length > 0) {
        setSaveError(errors.join(" • "));
      } else {
        setSavedNote("Tersimpan.");
        window.setTimeout(() => setSavedNote(""), 3000);
      }
    } catch (err) {
      setSaveError(err instanceof ApiRequestError ? err.message : "Gagal menyimpan perubahan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct() {
    if (!product) return;
    const confirmed = window.confirm(
      "Produk yang pernah dipesan akan diarsipkan, bukan dihapus permanen (PRD §15.5). Lanjutkan?"
    );
    if (!confirmed) return;
    setDeleting(true);
    setSaveError("");
    try {
      const res = await deleteProduct(productId);
      if (res.archived) {
        setStatus("archived");
        setProductOriginal((cur) => (cur ? { ...cur, status: "archived" } : cur));
        setSavedNote("Produk pernah dipesan — diarsipkan, bukan dihapus permanen.");
        window.setTimeout(() => setSavedNote(""), 4000);
      } else {
        router.push("/produk");
      }
    } catch (err) {
      setSaveError(err instanceof ApiRequestError ? err.message : "Gagal menghapus produk.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleDeleteVariant(v: VariantEdit) {
    const confirmed = window.confirm(
      `Hapus varian ${v.sku}? Kalau pernah dipesan, akan dinonaktifkan, bukan dihapus permanen (PRD §15.5).`
    );
    if (!confirmed) return;
    updateVariantField(v.id, "saving", true);
    updateVariantField(v.id, "error", "");
    try {
      const res = await deleteVariant(v.id);
      if (res.archived) {
        updateVariantField(v.id, "isActive", false);
        updateVariantField(v.id, "saving", false);
      } else {
        setVariants((cur) => cur.filter((x) => x.id !== v.id));
      }
    } catch (err) {
      updateVariantField(v.id, "saving", false);
      updateVariantField(v.id, "error", err instanceof ApiRequestError ? err.message : "Gagal menghapus varian.");
    }
  }

  async function submitAddVariant() {
    setAddVariantError("");
    const priceIdr = Number(newVariant.priceIdr);
    const weightGrams = Number(newVariant.weightGrams);
    const lengthCm = Number(newVariant.lengthCm);
    const widthCm = Number(newVariant.widthCm);
    const heightCm = Number(newVariant.heightCm);
    if (!newVariant.sku.trim() || !priceIdr || !weightGrams || !lengthCm || !widthCm || !heightCm) {
      setAddVariantError("SKU, harga, berat, dan dimensi wajib diisi dan lebih dari 0 (PRD §9.1).");
      return;
    }
    if (product && product.options.some((o) => !newVariantOptionValues[o.id])) {
      setAddVariantError("Pilih nilai untuk setiap opsi varian (mis. Ukuran, Warna).");
      return;
    }
    setAddingVariant(true);
    try {
      await createVariant(productId, {
        sku: newVariant.sku.trim(),
        priceIdr,
        weightGrams,
        lengthCm,
        widthCm,
        heightCm,
        barcode: newVariant.barcode.trim() || null,
        optionValueIds: Object.values(newVariantOptionValues),
      });
      setShowAddVariant(false);
      setNewVariant(emptyNewVariant);
      setNewVariantOptionValues({});
      await load();
    } catch (err) {
      setAddVariantError(err instanceof ApiRequestError ? err.message : "Gagal menambah varian.");
    } finally {
      setAddingVariant(false);
    }
  }

  if (loading) {
    return <div className="text-muted">Memuat produk...</div>;
  }

  if (loadError || !product) {
    return (
      <div>
        <Link href="/produk" className="btn btn-ghost mb-4 inline-flex">
          &larr; Kembali ke daftar produk
        </Link>
        <div className="card text-danger">{loadError || "Produk tidak ditemukan."}</div>
      </div>
    );
  }

  return (
    <div>
      <Link href="/produk" className="btn btn-ghost mb-4 inline-flex">
        &larr; Kembali ke daftar produk
      </Link>

      <div className="grid gap-6" style={{ gridTemplateColumns: "1fr 340px" }}>
        <div className="flex flex-col gap-6">
          <div className="card">
            <div className="card-title mb-3.5">Informasi Produk</div>
            <div className="grid grid-cols-2 gap-4">
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Nama Produk</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="field">
                <label>Kategori</label>
                <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Tanpa kategori</option>
                  {categoryTree.map((c) => (
                    <option key={c.id} value={c.id}>
                      {"  ".repeat(c.depth)}
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Status</label>
                <select
                  className="input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Slug</label>
                <input className="input" value={slug} onChange={(e) => setSlug(e.target.value)} />
              </div>
              <div className="field">
                <label>Kelas Pajak</label>
                <select
                  className="input"
                  value={taxClass}
                  disabled={isStaff}
                  onChange={(e) => setTaxClass(e.target.value as TaxClass)}
                >
                  {TAX_CLASS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Deskripsi</label>
                <textarea
                  className="input"
                  rows={4}
                  value={descriptionHtml}
                  onChange={(e) => setDescriptionHtml(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex justify-between items-baseline mb-3.5">
              <div className="card-title">Varian ({variants.length})</div>
              <button className="btn btn-secondary" onClick={() => setShowAddVariant(true)}>
                + Tambah Varian
              </button>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Opsi</th>
                  <th className="text-right">Harga</th>
                  <th className="text-right">Berat (g)</th>
                  <th>Dimensi (p&times;l&times;t cm)</th>
                  <th className="text-right">Stok</th>
                  <th>Pre-Order</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v) => {
                  const missingWeight = !Number(v.weightGrams);
                  const missingDims = !Number(v.lengthCm) || !Number(v.widthCm) || !Number(v.heightCm);
                  const warnClass = "text-accent-700 font-semibold";
                  return (
                    <tr key={v.id}>
                      <td>
                        {v.sku}
                        {!v.isActive && <div className="tag tag-neutral mt-1">Nonaktif</div>}
                      </td>
                      <td>{v.optionsLabel || "-"}</td>
                      <td className="text-right">
                        {isStaff ? (
                          <span className="tabular-nums">{fmtIDR(Number(v.priceIdr) || 0)}</span>
                        ) : (
                          <input
                            className="input text-right tabular-nums"
                            style={{ minHeight: 30, padding: "3px 8px", display: "inline-block", width: 120 }}
                            value={fmtIDR(Number(v.priceIdr) || 0)}
                            onChange={(e) =>
                              updateVariantField(v.id, "priceIdr", e.target.value.replace(/[^\d]/g, ""))
                            }
                          />
                        )}
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          className={`input text-right tabular-nums ${missingWeight ? warnClass : ""}`}
                          style={{ minHeight: 30, padding: "3px 8px", width: 80 }}
                          value={v.weightGrams}
                          onChange={(e) => updateVariantField(v.id, "weightGrams", e.target.value.replace(/[^\d]/g, ""))}
                        />
                        {missingWeight && <div className="text-[10px] text-accent-700 font-semibold mt-0.5">BELUM DIISI</div>}
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            className={`input tabular-nums ${missingDims ? warnClass : ""}`}
                            style={{ minHeight: 30, padding: "3px 6px", width: 52 }}
                            value={v.lengthCm}
                            onChange={(e) => updateVariantField(v.id, "lengthCm", e.target.value.replace(/[^\d]/g, ""))}
                          />
                          <span className="text-muted">&times;</span>
                          <input
                            type="number"
                            className={`input tabular-nums ${missingDims ? warnClass : ""}`}
                            style={{ minHeight: 30, padding: "3px 6px", width: 52 }}
                            value={v.widthCm}
                            onChange={(e) => updateVariantField(v.id, "widthCm", e.target.value.replace(/[^\d]/g, ""))}
                          />
                          <span className="text-muted">&times;</span>
                          <input
                            type="number"
                            className={`input tabular-nums ${missingDims ? warnClass : ""}`}
                            style={{ minHeight: 30, padding: "3px 6px", width: 52 }}
                            value={v.heightCm}
                            onChange={(e) => updateVariantField(v.id, "heightCm", e.target.value.replace(/[^\d]/g, ""))}
                          />
                        </div>
                        {missingDims && <div className="text-[10px] text-accent-700 font-semibold mt-0.5">BELUM DIISI</div>}
                      </td>
                      <td className="text-right tabular-nums">{v.stockOnHand}</td>
                      <td>
                        <label className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={v.isPreorder}
                            onChange={(e) => updateVariantField(v.id, "isPreorder", e.target.checked)}
                          />
                          PO
                        </label>
                        {v.isPreorder && (
                          <div className="flex flex-col gap-1 mt-1">
                            <input
                              type="date"
                              className="input"
                              style={{ minHeight: 28, padding: "2px 6px", width: 130 }}
                              value={v.preorderEtaDate}
                              onChange={(e) => updateVariantField(v.id, "preorderEtaDate", e.target.value)}
                            />
                            <input
                              className="input"
                              placeholder="Kuota"
                              style={{ minHeight: 28, padding: "2px 6px", width: 130 }}
                              value={v.preorderQuota}
                              onChange={(e) =>
                                updateVariantField(v.id, "preorderQuota", e.target.value.replace(/[^\d]/g, ""))
                              }
                            />
                          </div>
                        )}
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost text-danger"
                          disabled={v.saving}
                          onClick={() => handleDeleteVariant(v)}
                        >
                          Hapus
                        </button>
                        {v.error && <div className="text-[10px] text-danger mt-0.5">{v.error}</div>}
                      </td>
                    </tr>
                  );
                })}
                {variants.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-6">
                      Belum ada varian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="text-xs text-accent-700 mt-2.5">
              Berat dan tiga dimensi wajib diisi — produk aktif tanpa nilai ini ditolak sistem.
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="card">
            <div className="card-title mb-2.5">Gambar</div>
            <div className="grid grid-cols-2 gap-2">
              <ImageSlot label="Foto 1" />
              <ImageSlot label="Foto 2" />
            </div>
            <div className="text-xs text-muted mt-2">
              Rasio 1:1 wajib, min. 1200&times;1200px. {product.images.length} gambar tersimpan — upload belum tersedia.
            </div>
          </div>

          <button className="btn btn-primary btn-block" onClick={handleSaveAll} disabled={saving}>
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
          {savedNote && <div className="text-xs text-accent-700 text-center">{savedNote}</div>}
          {saveError && <div className="text-xs text-danger text-center">{saveError}</div>}

          <button
            className="btn btn-secondary btn-block text-danger"
            onClick={handleDeleteProduct}
            disabled={deleting || status === "archived"}
          >
            {deleting ? "Memproses..." : status === "archived" ? "Sudah Diarsipkan" : "Hapus Produk"}
          </button>
        </div>
      </div>

      {showAddVariant && (
        <Dialog
          title="Tambah Varian"
          onClose={() => {
            if (!addingVariant) setShowAddVariant(false);
          }}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setShowAddVariant(false)} disabled={addingVariant}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={submitAddVariant} disabled={addingVariant}>
                {addingVariant ? "Menyimpan..." : "Tambah Varian"}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            {product.options.map((opt) => (
              <div className="field" key={opt.id}>
                <label>{opt.name}</label>
                <select
                  className="input"
                  value={newVariantOptionValues[opt.id] ?? ""}
                  onChange={(e) =>
                    setNewVariantOptionValues((cur) => ({ ...cur, [opt.id]: Number(e.target.value) }))
                  }
                >
                  <option value="">Pilih {opt.name}</option>
                  {opt.values.map((val) => (
                    <option key={val.id} value={val.id}>
                      {val.value}
                    </option>
                  ))}
                </select>
              </div>
            ))}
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
                <label>Barcode</label>
                <input
                  className="input"
                  value={newVariant.barcode}
                  onChange={(e) => setNewVariant((v) => ({ ...v, barcode: e.target.value }))}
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
            {addVariantError && <div className="text-sm text-danger">{addVariantError}</div>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
