"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, totp: totp || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === "TOTP_REQUIRED") {
          setNeedsTotp(true);
          setError("Akun ini pakai 2FA — masukkan kode dari authenticator app.");
        } else if (data.error === "TOTP_INVALID") {
          setError("Kode 2FA salah, coba lagi.");
        } else if (data.error === "TOO_MANY_ATTEMPTS") {
          setError("Terlalu banyak percobaan. Coba lagi beberapa menit lagi.");
        } else if (data.error === "INVALID_CREDENTIALS") {
          setError("Email atau password salah.");
        } else {
          setError(data.error ?? "Login gagal, coba lagi.");
        }
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Tidak bisa menghubungi server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg text-text px-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-8 flex flex-col gap-4">
        <div>
          <div className="font-heading font-semibold text-2xl">Kalya &amp; Co.</div>
          <div className="text-sm text-muted mt-0.5">Masuk ke Admin Panel</div>
        </div>

        <div className="field">
          <label>Email</label>
          <input
            className="input"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="field">
          <label>Password</label>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {needsTotp && (
          <div className="field">
            <label>Kode 2FA</label>
            <input
              className="input"
              inputMode="numeric"
              maxLength={6}
              value={totp}
              onChange={(e) => setTotp(e.target.value)}
              autoFocus
            />
          </div>
        )}

        {error && <div className="text-sm text-danger">{error}</div>}

        <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
          {loading ? "Memproses..." : "Masuk"}
        </button>
      </form>
    </div>
  );
}
