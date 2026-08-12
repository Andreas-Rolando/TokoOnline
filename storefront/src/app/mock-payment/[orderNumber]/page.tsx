// Halaman dev-only: pengganti redirect Midtrans Snap selama kredensial sandbox belum disambung.
"use client";

import { useState, use } from "react";

export default function MockPaymentPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  async function simulatePayment() {
    setStatus("loading");
    try {
      const res = await fetch("/api/dev/mock-pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber }),
      });
      setStatus(res.ok ? "done" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <main style={{ maxWidth: 480, margin: "80px auto", padding: 24, fontFamily: "sans-serif" }}>
      <h1>Simulasi Pembayaran (Dev Only)</h1>
      <p>
        Order <strong>{orderNumber}</strong> — halaman ini menggantikan redirect Midtrans Snap
        selama kredensial sandbox belum diisi di modul Pembayaran admin.
      </p>
      <button onClick={simulatePayment} disabled={status === "loading" || status === "done"}>
        {status === "done" ? "Pembayaran berhasil disimulasikan" : "Simulasikan Bayar Sekarang"}
      </button>
      {status === "error" && <p style={{ color: "red" }}>Gagal memproses simulasi.</p>}
    </main>
  );
}
