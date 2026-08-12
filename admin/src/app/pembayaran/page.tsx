"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { apiFetch, apiErrorMessage } from "@/lib/api/http";

type PaymentGatewayConfigDto = {
  id: number;
  provider: string;
  environment: string;
  serverKey: string | null; // masked
  clientKey: string | null; // masked
  isActive: boolean;
  activeMethodsJson: unknown;
};

const METHOD_CATALOG: { code: string; label: string }[] = [
  { code: "qris", label: "QRIS" },
  { code: "gopay", label: "GoPay" },
  { code: "shopeepay", label: "ShopeePay" },
  { code: "bca_va", label: "Virtual Account BCA" },
  { code: "bni_va", label: "Virtual Account BNI" },
  { code: "credit_card", label: "Kartu Kredit" },
];

function toMethodArray(json: unknown): string[] {
  return Array.isArray(json) ? json.filter((x): x is string => typeof x === "string") : [];
}

export default function PaymentPage() {
  const [config, setConfig] = useState<PaymentGatewayConfigDto | null>(null);
  const [environment, setEnvironment] = useState<"sandbox" | "production">("sandbox");
  const [serverKeyInput, setServerKeyInput] = useState("");
  const [clientKeyInput, setClientKeyInput] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [activeMethods, setActiveMethods] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function load() {
    setLoading(true);
    setLoadError("");
    try {
      const data = await apiFetch<{ configs: PaymentGatewayConfigDto[] }>("/api/settings/payment-gateway");
      const midtrans = data.configs.find((c) => c.provider === "midtrans") ?? null;
      setConfig(midtrans);
      setEnvironment((midtrans?.environment as "sandbox" | "production") ?? "sandbox");
      setIsActive(midtrans?.isActive ?? false);
      setActiveMethods(toMethodArray(midtrans?.activeMethodsJson));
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

  function toggleMethod(code: string) {
    setActiveMethods((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));
  }

  async function save() {
    setSaving(true);
    setSaveNote("");
    setTestResult(null);
    try {
      await apiFetch("/api/settings/payment-gateway", {
        method: "PATCH",
        body: JSON.stringify({
          provider: "midtrans",
          environment,
          isActive,
          activeMethodsJson: activeMethods,
          ...(serverKeyInput ? { serverKey: serverKeyInput } : {}),
          ...(clientKeyInput ? { clientKey: clientKeyInput } : {}),
        }),
      });
      setServerKeyInput("");
      setClientKeyInput("");
      setSaveNote("Kredensial gateway tersimpan.");
      window.setTimeout(() => setSaveNote(""), 3000);
      await load();
    } catch (err) {
      setSaveNote(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiFetch<{ ok: boolean; message: string }>("/api/settings/payment-gateway/test", {
        method: "POST",
        body: JSON.stringify({ provider: "midtrans" }),
      });
      setTestResult(result);
    } catch (err) {
      setTestResult({ ok: false, message: apiErrorMessage(err) });
    } finally {
      setTesting(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader moduleId="payment" />
        <div className="text-sm text-muted">Memuat pengaturan pembayaran…</div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader moduleId="payment" />

      {loadError && <div className="text-sm text-accent-700 mb-4">{loadError}</div>}

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="card-title mb-3.5">Kredensial Gateway (Midtrans)</div>
          <div className="field">
            <label>Environment</label>
            <select className="input" value={environment} onChange={(e) => setEnvironment(e.target.value as "sandbox" | "production")}>
              <option value="sandbox">Sandbox</option>
              <option value="production">Production</option>
            </select>
          </div>
          <div className="field">
            <label>Server Key</label>
            <input
              className="input"
              placeholder={config?.serverKey ?? "Belum diisi"}
              value={serverKeyInput}
              onChange={(e) => setServerKeyInput(e.target.value)}
            />
            {config?.serverKey && <div className="text-xs text-muted mt-1">Saat ini: {config.serverKey}</div>}
          </div>
          <div className="field">
            <label>Client Key</label>
            <input
              className="input"
              placeholder={config?.clientKey ?? "Belum diisi"}
              value={clientKeyInput}
              onChange={(e) => setClientKeyInput(e.target.value)}
            />
            {config?.clientKey && <div className="text-xs text-muted mt-1">Saat ini: {config.clientKey}</div>}
          </div>
          <label className="radio">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span className="dot" /> Aktifkan gateway ini
          </label>
          <div className="flex gap-2 mt-3.5">
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? "Menyimpan…" : "Simpan"}
            </button>
            <button className="btn btn-secondary" onClick={testConnection} disabled={testing || !config?.serverKey}>
              {testing ? "Menguji…" : "Uji Koneksi"}
            </button>
          </div>
          {saveNote && <div className="text-xs text-accent-700 mt-2">{saveNote}</div>}
          {testResult && (
            <div className={`text-xs mt-2 ${testResult.ok ? "text-accent-700" : "text-danger"}`}>
              {testResult.ok ? "✓ " : "✕ "}
              {testResult.message}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title mb-3.5">Metode Aktif</div>
          {METHOD_CATALOG.map((m) => (
            <label key={m.code} className="radio flex justify-between py-1.5 border-b border-divider text-sm last:border-b-0">
              <span>{m.label}</span>
              <span className="flex items-center gap-2">
                <input type="checkbox" checked={activeMethods.includes(m.code)} onChange={() => toggleMethod(m.code)} />
                <span className="dot" />
              </span>
            </label>
          ))}
          <div className="text-xs text-muted mt-3">Perubahan metode aktif ikut tersimpan saat menekan &quot;Simpan&quot; di kartu kredensial.</div>
        </div>

        <div className="card p-0" style={{ gridColumn: "1 / -1" }}>
          <div className="card-title px-5 pt-5">Riwayat Transaksi &amp; Webhook</div>
          <div className="px-5 pb-5 text-sm text-muted">
            Riwayat transaksi pembayaran mengikuti data Order (belum ada endpoint admin khusus untuk daftar transaksi gateway
            di luar detail order) — lihat status pembayaran per order di modul Order.
          </div>
        </div>
      </div>
    </div>
  );
}
