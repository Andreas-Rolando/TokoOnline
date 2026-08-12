"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { fmtIDR } from "@/lib/format";
import { apiFetch, apiErrorMessage } from "@/lib/api/http";

type TaxSettingsDto = {
  is_pkp: boolean;
  npwp: string | null;
  nominal_rate_percent: number;
  dpp_factor_numerator: number;
  dpp_factor_denominator: number;
  price_display_mode: "inclusive" | "exclusive";
  shipping_is_taxable: boolean;
};

const DEFAULT_SETTINGS: TaxSettingsDto = {
  is_pkp: false,
  npwp: "",
  nominal_rate_percent: 12,
  dpp_factor_numerator: 11,
  dpp_factor_denominator: 12,
  price_display_mode: "inclusive",
  shipping_is_taxable: true,
};

const EXAMPLE_SUBTOTAL_IDR = 111000;

// Cermin dari calcLineTax kelas "standard" di packages/core/src/tax.ts — direplikasi
// (bukan diimpor) supaya halaman client ini tidak menyeret dependency server-only paket
// @ndooo/core (mis. Argon2id/JWT) ke bundle browser.
function computeExample(settings: TaxSettingsDto) {
  if (!settings.is_pkp) {
    return { hargaJual: EXAMPLE_SUBTOTAL_IDR, dpp: 0, ppn: 0 };
  }
  const rate = (settings.nominal_rate_percent / 100) * (settings.dpp_factor_numerator / settings.dpp_factor_denominator);
  const hargaJual = Math.round(EXAMPLE_SUBTOTAL_IDR / (1 + rate));
  const dpp = Math.round(hargaJual * (settings.dpp_factor_numerator / settings.dpp_factor_denominator));
  const ppn = Math.round(dpp * (settings.nominal_rate_percent / 100));
  return { hargaJual, dpp, ppn };
}

export default function TaxPage() {
  const [settings, setSettings] = useState<TaxSettingsDto>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState("");

  useEffect(() => {
    (async () => {
      setLoading(true);
      setLoadError("");
      try {
        const data = await apiFetch<{ taxSettings: TaxSettingsDto | null }>("/api/settings/tax");
        if (data.taxSettings) setSettings({ ...DEFAULT_SETTINGS, ...data.taxSettings });
      } catch (err) {
        setLoadError(apiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function save() {
    setSaving(true);
    setSaveNote("");
    try {
      const data = await apiFetch<{ taxSettings: TaxSettingsDto }>("/api/settings/tax", {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      setSettings({ ...DEFAULT_SETTINGS, ...data.taxSettings });
      setSaveNote("Pengaturan pajak tersimpan.");
      window.setTimeout(() => setSaveNote(""), 3000);
    } catch (err) {
      setSaveNote(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader moduleId="tax" />
        <div className="text-sm text-muted">Memuat pengaturan pajak…</div>
      </div>
    );
  }

  const example = computeExample(settings);

  return (
    <div>
      <PageHeader moduleId="tax" />

      {loadError && <div className="text-sm text-accent-700 mb-4">{loadError}</div>}

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="card-title mb-3.5">Pengaturan PPN</div>
          <label className="radio">
            <input
              type="checkbox"
              checked={settings.is_pkp}
              onChange={(e) => setSettings({ ...settings, is_pkp: e.target.checked })}
            />
            <span className="dot" /> Sudah PKP (is_pkp)
          </label>
          <div className="text-xs text-muted my-1.5 mb-3.5">
            {settings.is_pkp
              ? "Aktif — toko memungut PPN pada setiap transaksi."
              : "Nonaktif — toko berjalan tanpa memungut PPN sampai flag ini dinyalakan."}
          </div>
          <div className="field">
            <label>NPWP</label>
            <input
              className="input"
              placeholder="Belum diisi"
              value={settings.npwp ?? ""}
              onChange={(e) => setSettings({ ...settings, npwp: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Tarif Nominal PPN (%)</label>
            <input
              className="input"
              type="number"
              value={settings.nominal_rate_percent}
              onChange={(e) => setSettings({ ...settings, nominal_rate_percent: Number(e.target.value) })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="field">
              <label>Faktor DPP — Pembilang</label>
              <input
                className="input"
                type="number"
                value={settings.dpp_factor_numerator}
                onChange={(e) => setSettings({ ...settings, dpp_factor_numerator: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Faktor DPP — Penyebut</label>
              <input
                className="input"
                type="number"
                value={settings.dpp_factor_denominator}
                onChange={(e) => setSettings({ ...settings, dpp_factor_denominator: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="field">
            <label>Mode Tampilan Harga</label>
            <select
              className="input"
              value={settings.price_display_mode}
              onChange={(e) => setSettings({ ...settings, price_display_mode: e.target.value as "inclusive" | "exclusive" })}
            >
              <option value="inclusive">Inklusif Pajak</option>
              <option value="exclusive">Eksklusif Pajak</option>
            </select>
          </div>
          <label className="radio">
            <input
              type="checkbox"
              checked={settings.shipping_is_taxable}
              onChange={(e) => setSettings({ ...settings, shipping_is_taxable: e.target.checked })}
            />
            <span className="dot" /> Ongkir kena PPN
          </label>
          <button className="btn btn-primary mt-3.5" onClick={save} disabled={saving}>
            {saving ? "Menyimpan…" : "Simpan Pengaturan"}
          </button>
          {saveNote && <div className="text-xs text-accent-700 mt-2">{saveNote}</div>}
        </div>

        <div className="card">
          <div className="card-title mb-3.5">Contoh Perhitungan (subtotal {fmtIDR(EXAMPLE_SUBTOTAL_IDR)})</div>
          <table className="table">
            <tbody>
              <tr>
                <td>Harga tampil (inklusif)</td>
                <td className="text-right tabular-nums">{fmtIDR(EXAMPLE_SUBTOTAL_IDR)}</td>
              </tr>
              <tr>
                <td>Harga jual (DPP)</td>
                <td className="text-right tabular-nums">{fmtIDR(example.hargaJual)}</td>
              </tr>
              <tr>
                <td>
                  DPP nilai lain ({settings.dpp_factor_numerator}/{settings.dpp_factor_denominator})
                </td>
                <td className="text-right tabular-nums">{fmtIDR(example.dpp)}</td>
              </tr>
              <tr>
                <td>PPN ({settings.nominal_rate_percent}% &times; DPP nilai lain)</td>
                <td className="text-right tabular-nums">{fmtIDR(example.ppn)}</td>
              </tr>
              <tr className="font-semibold">
                <td>Total dibayar</td>
                <td className="text-right tabular-nums">{fmtIDR(EXAMPLE_SUBTOTAL_IDR)}</td>
              </tr>
            </tbody>
          </table>
          {!settings.is_pkp && (
            <div className="text-xs text-muted mt-3">
              Toko belum PKP — PPN tidak dipungut, harga jual sama dengan harga tampil.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
