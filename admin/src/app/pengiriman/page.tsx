"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { apiFetch, apiErrorMessage } from "@/lib/api/http";

type CourierDto = { id: number; courierCode: string; name: string; isActive: boolean };

type ShippingProviderConfigDto = {
  id: number;
  provider: string;
  environment: string;
  apiKey: string | null; // masked
  isActive: boolean;
};

type ShippingSettingsDto = {
  origin_address_json?: {
    label?: string | null;
    address?: string | null;
    city?: string | null;
    postalCode?: string | null;
  } | null;
  handling_fee_idr?: number | null;
  free_shipping_min_subtotal_idr?: number | null;
} | null;

export default function ShippingPage() {
  const [couriers, setCouriers] = useState<CourierDto[]>([]);
  const [config, setConfig] = useState<ShippingProviderConfigDto | null>(null);
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [providerActive, setProviderActive] = useState(false);

  const [label, setLabel] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [handlingFee, setHandlingFee] = useState("");
  const [freeShippingMin, setFreeShippingMin] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);
  const [configNote, setConfigNote] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsNote, setSettingsNote] = useState("");
  const [courierBusy, setCourierBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const [providerData, courierData] = await Promise.all([
        apiFetch<{ configs: ShippingProviderConfigDto[]; shippingSettings: ShippingSettingsDto }>(
          "/api/settings/shipping-provider"
        ),
        apiFetch<{ couriers: CourierDto[] }>("/api/settings/couriers"),
      ]);

      const biteship = providerData.configs.find((c) => c.provider === "biteship") ?? null;
      setConfig(biteship);
      setEnvironment((biteship?.environment as "sandbox" | "production") ?? "sandbox");
      setProviderActive(biteship?.isActive ?? false);

      const s = providerData.shippingSettings;
      setLabel(s?.origin_address_json?.label ?? "");
      setAddress(s?.origin_address_json?.address ?? "");
      setCity(s?.origin_address_json?.city ?? "");
      setPostalCode(s?.origin_address_json?.postalCode ?? "");
      setHandlingFee(s?.handling_fee_idr != null ? String(s.handling_fee_idr) : "");
      setFreeShippingMin(s?.free_shipping_min_subtotal_idr != null ? String(s.free_shipping_min_subtotal_idr) : "");

      setCouriers(courierData.couriers);
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    load();
  }, []);

  async function saveConfig() {
    setSavingConfig(true);
    setConfigNote("");
    try {
      await apiFetch("/api/settings/shipping-provider", {
        method: "PATCH",
        body: JSON.stringify({
          provider: "biteship",
          environment,
          isActive: providerActive,
          ...(apiKeyInput ? { apiKey: apiKeyInput } : {}),
        }),
      });
      setApiKeyInput("");
      setConfigNote("Kredensial Biteship tersimpan.");
      window.setTimeout(() => setConfigNote(""), 3000);
      await load();
    } catch (err) {
      setConfigNote(apiErrorMessage(err));
    } finally {
      setSavingConfig(false);
    }
  }

  async function saveShippingSettings() {
    setSavingSettings(true);
    setSettingsNote("");
    try {
      await apiFetch("/api/settings/shipping-provider", {
        method: "PUT",
        body: JSON.stringify({
          originAddress: { label: label || null, address: address || null, city: city || null, postalCode: postalCode || null },
          handlingFeeIdr: handlingFee ? Number(handlingFee) : null,
          freeShippingMinSubtotalIdr: freeShippingMin ? Number(freeShippingMin) : null,
        }),
      });
      setSettingsNote("Alamat & aturan ongkir tersimpan.");
      window.setTimeout(() => setSettingsNote(""), 3000);
    } catch (err) {
      setSettingsNote(apiErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  }

  async function toggleCourier(c: CourierDto) {
    setCourierBusy(c.courierCode);
    try {
      await apiFetch("/api/settings/couriers", {
        method: "PATCH",
        body: JSON.stringify({ courierCode: c.courierCode, isActive: !c.isActive }),
      });
      setCouriers((cur) => cur.map((x) => (x.courierCode === c.courierCode ? { ...x, isActive: !x.isActive } : x)));
    } catch (err) {
      setLoadError(apiErrorMessage(err));
    } finally {
      setCourierBusy(null);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader moduleId="shipping" />
        <div className="text-sm text-muted">Memuat pengaturan pengiriman…</div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader moduleId="shipping" />

      {loadError && <div className="text-sm text-accent-700 mb-4">{loadError}</div>}

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="card-title mb-3.5">Kurir Aktif (via Biteship)</div>
          {couriers.length === 0 && <div className="text-sm text-muted">Belum ada kurir terdaftar.</div>}
          {couriers.map((c) => (
            <div key={c.courierCode} className="flex justify-between items-center py-2.5 border-b border-divider last:border-b-0">
              <span>{c.name}</span>
              <label className="radio">
                <input
                  type="checkbox"
                  checked={c.isActive}
                  disabled={courierBusy === c.courierCode}
                  onChange={() => toggleCourier(c)}
                />
                <span className="dot" /> {c.isActive ? "Aktif" : "Nonaktif"}
              </label>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="card-title mb-3.5">Kredensial Biteship</div>
          <div className="field">
            <label>Environment</label>
            <select className="input" value={environment} onChange={(e) => setEnvironment(e.target.value as "sandbox" | "production")}>
              <option value="sandbox">Sandbox</option>
              <option value="production">Production</option>
            </select>
          </div>
          <div className="field">
            <label>API Key</label>
            <input
              className="input"
              placeholder={config?.apiKey ?? "Belum diisi"}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
            />
            {config?.apiKey && <div className="text-xs text-muted mt-1">Saat ini: {config.apiKey} — kosongkan untuk tidak mengubah.</div>}
          </div>
          <label className="radio">
            <input type="checkbox" checked={providerActive} onChange={(e) => setProviderActive(e.target.checked)} />
            <span className="dot" /> Aktifkan integrasi Biteship
          </label>
          <button className="btn btn-primary mt-3.5" onClick={saveConfig} disabled={savingConfig}>
            {savingConfig ? "Menyimpan…" : "Simpan Kredensial"}
          </button>
          {configNote && <div className="text-xs text-accent-700 mt-2">{configNote}</div>}
        </div>

        <div className="card">
          <div className="card-title mb-2.5">Alamat Asal</div>
          <div className="field">
            <label>Label Gudang</label>
            <input className="input" placeholder="Gudang Utama — Jakarta Barat" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="field">
            <label>Alamat Lengkap</label>
            <textarea className="input" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="field">
              <label>Kota</label>
              <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="field">
              <label>Kode Pos</label>
              <input className="input" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title mb-2.5">Biaya &amp; Gratis Ongkir</div>
          <div className="field">
            <label>Biaya Penanganan (Rp)</label>
            <input className="input" placeholder="0" value={handlingFee} onChange={(e) => setHandlingFee(e.target.value)} />
          </div>
          <div className="field">
            <label>Min. Belanja Gratis Ongkir (Rp)</label>
            <input className="input" placeholder="200000" value={freeShippingMin} onChange={(e) => setFreeShippingMin(e.target.value)} />
          </div>
          <div className="text-xs text-muted mb-3">Subsidi maksimum gratis ongkir diatur per-promo di modul Promo.</div>
          <button className="btn btn-primary" onClick={saveShippingSettings} disabled={savingSettings}>
            {savingSettings ? "Menyimpan…" : "Simpan Alamat & Aturan"}
          </button>
          {settingsNote && <div className="text-xs text-accent-700 mt-2">{settingsNote}</div>}
        </div>
      </div>
    </div>
  );
}
