"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { fmtIDR } from "@/lib/format";
import { apiFetch, apiErrorMessage } from "@/lib/api/http";

const TYPE_LABELS: Record<PromotionDto["type"], string> = {
  percentage: "Persentase",
  fixed_amount: "Nominal Tetap",
  free_shipping: "Gratis Ongkir",
};

type PromotionDto = {
  id: number;
  name: string;
  code: string | null;
  type: "percentage" | "fixed_amount" | "free_shipping";
  value: number;
  appliesTo: "all" | "category" | "product" | "collection";
  minSubtotalIdr: number | null;
  maxDiscountIdr: number | null;
  maxShippingSubsidyIdr: number | null;
  excludesPreorder: boolean;
  startsAt: string | null;
  endsAt: string | null;
  usageLimitTotal: number | null;
  usageLimitPerCustomer: number | null;
  isStackable: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count: { redemptions: number };
};

function formatValue(p: PromotionDto): string {
  if (p.type === "percentage") {
    return `${p.value}%${p.maxDiscountIdr ? ` (maks ${fmtIDR(p.maxDiscountIdr)})` : ""}`;
  }
  if (p.type === "fixed_amount") return fmtIDR(p.value);
  return p.maxShippingSubsidyIdr ? `Maks subsidi ${fmtIDR(p.maxShippingSubsidyIdr)}` : "Gratis ongkir";
}

function formatDate(s: string): string {
  return new Date(s).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function formatPeriod(p: PromotionDto): string {
  if (!p.startsAt && !p.endsAt) return "Selalu aktif";
  if (p.startsAt && p.endsAt) return `${formatDate(p.startsAt)} – ${formatDate(p.endsAt)}`;
  if (p.startsAt) return `Mulai ${formatDate(p.startsAt)}`;
  return `Sampai ${formatDate(p.endsAt as string)}`;
}

type FormState = {
  name: string;
  code: string;
  type: PromotionDto["type"];
  value: string;
  minSubtotal: string;
  maxDiscount: string;
  maxShippingSubsidy: string;
  startsAt: string;
  endsAt: string;
  excludePreorder: boolean;
};

const EMPTY_FORM: FormState = {
  name: "",
  code: "",
  type: "percentage",
  value: "",
  minSubtotal: "",
  maxDiscount: "",
  maxShippingSubsidy: "",
  startsAt: "",
  endsAt: "",
  excludePreorder: true,
};

export default function PromoPage() {
  const [promotions, setPromotions] = useState<PromotionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNote, setSavedNote] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  async function loadPromotions() {
    setLoading(true);
    setLoadError("");
    try {
      const data = await apiFetch<{ promotions: PromotionDto[] }>("/api/promotions");
      setPromotions(data.promotions);
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    loadPromotions();
  }, []);

  async function handleSave() {
    setFormError("");
    if (!form.name.trim()) {
      setFormError("Nama promo wajib diisi.");
      return;
    }
    const value = Number(form.value);
    if (!form.value || Number.isNaN(value) || value < 0) {
      setFormError("Nilai promo harus angka.");
      return;
    }
    if (form.type === "percentage" && !form.maxDiscount) {
      setFormError("Maks. Diskon wajib diisi untuk promo persentase.");
      return;
    }
    if (form.type === "free_shipping" && !form.maxShippingSubsidy) {
      setFormError("Maks. Subsidi Ongkir wajib diisi untuk promo gratis ongkir.");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/promotions", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          code: form.code.trim() ? form.code.trim().toUpperCase() : null,
          type: form.type,
          value: form.type === "free_shipping" ? 0 : value,
          minSubtotalIdr: form.minSubtotal ? Number(form.minSubtotal) : null,
          maxDiscountIdr: form.type === "percentage" ? Number(form.maxDiscount) : null,
          maxShippingSubsidyIdr: form.type === "free_shipping" ? Number(form.maxShippingSubsidy) : null,
          excludesPreorder: form.excludePreorder,
          startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
          endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        }),
      });
      setForm(EMPTY_FORM);
      setSavedNote("Promo tersimpan.");
      window.setTimeout(() => setSavedNote(""), 3000);
      await loadPromotions();
    } catch (err) {
      setFormError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(p: PromotionDto) {
    setBusyId(p.id);
    try {
      if (p.isActive) {
        await apiFetch(`/api/promotions/${p.id}`, { method: "DELETE" });
      } else {
        await apiFetch(`/api/promotions/${p.id}`, {
          method: "PATCH",
          body: JSON.stringify({ isActive: true }),
        });
      }
      await loadPromotions();
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader moduleId="promo" />

      <div className="grid gap-6" style={{ gridTemplateColumns: "1.2fr 1fr" }}>
        <div className="card p-0">
          {loading ? (
            <div className="p-5 text-sm text-muted">Memuat promo…</div>
          ) : loadError ? (
            <div className="p-5 text-sm text-accent-700">{loadError}</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Promo</th>
                  <th>Tipe</th>
                  <th className="text-right">Nilai</th>
                  <th>Periode</th>
                  <th>PO</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {promotions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-muted text-center py-6">
                      Belum ada promo.
                    </td>
                  </tr>
                )}
                {promotions.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name}
                      <div className="text-xs text-muted">{p.code ?? "Otomatis"}</div>
                    </td>
                    <td>{TYPE_LABELS[p.type]}</td>
                    <td className="text-right">{formatValue(p)}</td>
                    <td className="text-muted">{formatPeriod(p)}</td>
                    <td>{p.excludesPreorder ? "Dikecualikan" : "Berlaku"}</td>
                    <td>
                      <span className={`tag ${p.isActive ? "tag-accent" : "tag-neutral"}`}>
                        {p.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-ghost"
                        disabled={busyId === p.id}
                        onClick={() => toggleActive(p)}
                      >
                        {p.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <div className="card-title mb-3.5">Buat Promo Baru</div>
          <div className="field">
            <label>Nama</label>
            <input
              className="input"
              placeholder="Gajian Sale"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Kode (opsional — kosongkan untuk otomatis)</label>
            <input
              className="input"
              placeholder="GAJIAN20"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Tipe</label>
            <select
              className="input"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as FormState["type"] })}
            >
              <option value="percentage">Persentase</option>
              <option value="fixed_amount">Nominal Tetap</option>
              <option value="free_shipping">Gratis Ongkir</option>
            </select>
          </div>
          {form.type !== "free_shipping" && (
            <div className="field">
              <label>{form.type === "percentage" ? "Nilai (%)" : "Nilai (Rp)"}</label>
              <input
                className="input"
                placeholder={form.type === "percentage" ? "20" : "25000"}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
              />
            </div>
          )}
          {form.type === "percentage" && (
            <div className="field">
              <label>Maks. Diskon (wajib untuk persentase)</label>
              <input
                className="input"
                placeholder="150000"
                value={form.maxDiscount}
                onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
              />
            </div>
          )}
          {form.type === "free_shipping" && (
            <div className="field">
              <label>Maks. Subsidi Ongkir (wajib)</label>
              <input
                className="input"
                placeholder="20000"
                value={form.maxShippingSubsidy}
                onChange={(e) => setForm({ ...form, maxShippingSubsidy: e.target.value })}
              />
            </div>
          )}
          <div className="field">
            <label>Min. Belanja (opsional)</label>
            <input
              className="input"
              placeholder="200000"
              value={form.minSubtotal}
              onChange={(e) => setForm({ ...form, minSubtotal: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="field">
              <label>Mulai (opsional)</label>
              <input
                type="date"
                className="input"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Berakhir (opsional)</label>
              <input
                type="date"
                className="input"
                value={form.endsAt}
                onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              />
            </div>
          </div>
          <label className="radio">
            <input
              type="checkbox"
              checked={form.excludePreorder}
              onChange={(e) => setForm({ ...form, excludePreorder: e.target.checked })}
            />
            <span className="dot" /> Kecualikan item Pre-Order
          </label>
          <button className="btn btn-primary btn-block mt-3.5" onClick={handleSave} disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan Promo"}
          </button>
          {formError && <div className="text-xs text-accent-700 mt-2">{formError}</div>}
          {savedNote && <div className="text-xs text-accent-700 mt-2">{savedNote}</div>}
        </div>
      </div>
    </div>
  );
}
