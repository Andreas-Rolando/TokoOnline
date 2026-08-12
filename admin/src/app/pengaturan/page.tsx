"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Dialog } from "@/components/dialog";
import { useRole } from "@/lib/role-context";
import { apiFetch, apiErrorMessage } from "@/lib/api/http";
import type { Role } from "@/lib/types";

type StoreSettingsDto = {
  storeName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsapp: string | null;
  address: string | null;
};

type AdminUserDto = {
  id: number;
  email: string;
  role: Role;
  isActive: boolean;
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

type AuditLogDto = {
  id: number;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
  actor: { email: string; role: Role } | null;
};

const ROLE_LABELS: Record<Role, string> = { owner: "Owner", manager: "Manager", staff: "Staff" };
const AUDIT_PAGE_SIZE = 10;

function formatDateTime(s: string | null): string {
  if (!s) return "Belum pernah";
  return new Date(s).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function SettingsPage() {
  const { session } = useRole();

  // Info toko
  const [store, setStore] = useState<StoreSettingsDto>({ storeName: "", contactEmail: "", contactPhone: "", whatsapp: "", address: "" });
  const [storeLoading, setStoreLoading] = useState(true);
  const [storeSaving, setStoreSaving] = useState(false);
  const [storeNote, setStoreNote] = useState("");

  // Akun admin
  const [admins, setAdmins] = useState<AdminUserDto[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [adminsError, setAdminsError] = useState("");
  const [busyAdminId, setBusyAdminId] = useState<number | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("staff");
  const [inviteError, setInviteError] = useState("");
  const [inviteSaving, setInviteSaving] = useState(false);

  // 2FA
  const [totpSetup, setTotpSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [totpToken, setTotpToken] = useState("");
  const [totpError, setTotpError] = useState("");
  const [totpBusy, setTotpBusy] = useState(false);

  // Audit log
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsPage, setLogsPage] = useState(1);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState("");

  async function loadStore() {
    setStoreLoading(true);
    try {
      const data = await apiFetch<{ settings: StoreSettingsDto | null }>("/api/settings/store");
      if (data.settings) setStore(data.settings);
    } catch (err) {
      setStoreNote(apiErrorMessage(err));
    } finally {
      setStoreLoading(false);
    }
  }

  async function loadAdmins() {
    setAdminsLoading(true);
    setAdminsError("");
    try {
      const data = await apiFetch<{ admins: AdminUserDto[] }>("/api/admin-users");
      setAdmins(data.admins);
    } catch (err) {
      setAdminsError(apiErrorMessage(err));
    } finally {
      setAdminsLoading(false);
    }
  }

  async function loadLogs(page: number) {
    setLogsLoading(true);
    setLogsError("");
    try {
      const data = await apiFetch<{ logs: AuditLogDto[]; total: number; page: number }>(
        `/api/audit-logs?page=${page}&pageSize=${AUDIT_PAGE_SIZE}`
      );
      setLogs(data.logs);
      setLogsTotal(data.total);
      setLogsPage(data.page);
    } catch (err) {
      setLogsError(apiErrorMessage(err));
    } finally {
      setLogsLoading(false);
    }
  }

  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect */
    loadStore();
    loadAdmins();
    loadLogs(1);
  }, []);

  async function saveStore() {
    setStoreSaving(true);
    setStoreNote("");
    try {
      const data = await apiFetch<{ settings: StoreSettingsDto }>("/api/settings/store", {
        method: "PATCH",
        body: JSON.stringify(store),
      });
      setStore(data.settings);
      setStoreNote("Info toko tersimpan.");
      window.setTimeout(() => setStoreNote(""), 3000);
    } catch (err) {
      setStoreNote(apiErrorMessage(err));
    } finally {
      setStoreSaving(false);
    }
  }

  async function submitInvite() {
    setInviteError("");
    if (!inviteEmail.trim() || !invitePassword) {
      setInviteError("Email dan password wajib diisi.");
      return;
    }
    if (invitePassword.length < 8) {
      setInviteError("Password minimal 8 karakter.");
      return;
    }
    setInviteSaving(true);
    try {
      await apiFetch("/api/admin-users", {
        method: "POST",
        body: JSON.stringify({ email: inviteEmail.trim(), password: invitePassword, role: inviteRole }),
      });
      setShowInvite(false);
      setInviteEmail("");
      setInvitePassword("");
      setInviteRole("staff");
      await loadAdmins();
    } catch (err) {
      setInviteError(apiErrorMessage(err));
    } finally {
      setInviteSaving(false);
    }
  }

  async function changeRole(admin: AdminUserDto, role: Role) {
    setBusyAdminId(admin.id);
    try {
      await apiFetch(`/api/admin-users/${admin.id}`, { method: "PATCH", body: JSON.stringify({ role }) });
      await loadAdmins();
    } catch (err) {
      setAdminsError(apiErrorMessage(err));
    } finally {
      setBusyAdminId(null);
    }
  }

  async function toggleAdminActive(admin: AdminUserDto) {
    setBusyAdminId(admin.id);
    try {
      if (admin.isActive) {
        await apiFetch(`/api/admin-users/${admin.id}`, { method: "DELETE" });
      } else {
        await apiFetch(`/api/admin-users/${admin.id}`, { method: "PATCH", body: JSON.stringify({ isActive: true }) });
      }
      await loadAdmins();
    } catch (err) {
      setAdminsError(apiErrorMessage(err));
    } finally {
      setBusyAdminId(null);
    }
  }

  async function startTotpSetup() {
    setTotpError("");
    setTotpToken("");
    try {
      const data = await apiFetch<{ secret: string; uri: string }>("/api/auth/totp");
      setTotpSetup(data);
    } catch (err) {
      setTotpError(apiErrorMessage(err));
    }
  }

  async function confirmTotpSetup() {
    if (!totpSetup) return;
    if (totpToken.length !== 6) {
      setTotpError("Masukkan kode 6 digit dari aplikasi authenticator.");
      return;
    }
    setTotpBusy(true);
    setTotpError("");
    try {
      await apiFetch("/api/auth/totp", {
        method: "POST",
        body: JSON.stringify({ secret: totpSetup.secret, token: totpToken }),
      });
      setTotpSetup(null);
      setTotpToken("");
      await loadAdmins();
    } catch (err) {
      setTotpError(apiErrorMessage(err));
    } finally {
      setTotpBusy(false);
    }
  }

  async function disableTotp() {
    setTotpBusy(true);
    setTotpError("");
    try {
      await apiFetch("/api/auth/totp", { method: "DELETE" });
      await loadAdmins();
    } catch (err) {
      setTotpError(apiErrorMessage(err));
    } finally {
      setTotpBusy(false);
    }
  }

  const currentAdmin = admins.find((a) => a.id === session?.id) ?? null;
  const totalLogPages = Math.max(1, Math.ceil(logsTotal / AUDIT_PAGE_SIZE));
  const qrSrc = totpSetup ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(totpSetup.uri)}` : "";

  return (
    <div>
      <PageHeader moduleId="settings" />

      <div className="grid grid-cols-2 gap-6">
        <div className="card">
          <div className="card-title mb-3.5">Info Toko</div>
          {storeLoading ? (
            <div className="text-sm text-muted">Memuat…</div>
          ) : (
            <>
              <div className="field">
                <label>Nama Toko</label>
                <input className="input" value={store.storeName} onChange={(e) => setStore({ ...store, storeName: e.target.value })} />
              </div>
              <div className="field">
                <label>Email Kontak</label>
                <input
                  className="input"
                  value={store.contactEmail ?? ""}
                  onChange={(e) => setStore({ ...store, contactEmail: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Telepon</label>
                <input
                  className="input"
                  value={store.contactPhone ?? ""}
                  onChange={(e) => setStore({ ...store, contactPhone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>WhatsApp</label>
                <input className="input" value={store.whatsapp ?? ""} onChange={(e) => setStore({ ...store, whatsapp: e.target.value })} />
              </div>
              <div className="field">
                <label>Alamat</label>
                <textarea
                  className="input"
                  rows={2}
                  value={store.address ?? ""}
                  onChange={(e) => setStore({ ...store, address: e.target.value })}
                />
              </div>
              <button className="btn btn-primary" onClick={saveStore} disabled={storeSaving}>
                {storeSaving ? "Menyimpan…" : "Simpan"}
              </button>
              {storeNote && <div className="text-xs text-accent-700 mt-2">{storeNote}</div>}
            </>
          )}
        </div>

        <div className="card p-0">
          <div className="flex justify-between items-baseline px-5 pt-5">
            <div className="card-title">Akun Admin</div>
            <button className="btn btn-secondary" onClick={() => setShowInvite(true)}>
              + Tambah Akun
            </button>
          </div>
          {adminsLoading ? (
            <div className="px-5 py-5 text-sm text-muted">Memuat…</div>
          ) : adminsError ? (
            <div className="px-5 py-5 text-sm text-accent-700">{adminsError}</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Peran</th>
                  <th>2FA</th>
                  <th>Status</th>
                  <th>Login Terakhir</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td>{a.email}</td>
                    <td>
                      <select
                        className="input"
                        value={a.role}
                        disabled={busyAdminId === a.id}
                        onChange={(e) => changeRole(a, e.target.value as Role)}
                      >
                        <option value="owner">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="staff">Staff</option>
                      </select>
                    </td>
                    <td>
                      <span className={`tag ${a.twoFactorEnabled ? "tag-accent" : "tag-neutral"}`}>
                        {a.twoFactorEnabled ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td>
                      <span className={`tag ${a.isActive ? "tag-accent" : "tag-outline"}`}>{a.isActive ? "Aktif" : "Nonaktif"}</span>
                    </td>
                    <td className="text-muted">{formatDateTime(a.lastLoginAt)}</td>
                    <td>
                      <button className="btn btn-ghost" disabled={busyAdminId === a.id} onClick={() => toggleAdminActive(a)}>
                        {a.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card" style={{ gridColumn: "1 / -1" }}>
          <div className="card-title mb-3.5">Keamanan Akun ({session?.email})</div>
          {currentAdmin?.twoFactorEnabled ? (
            <>
              <div className="flex items-center gap-2 mb-3">
                <span className="tag tag-accent">2FA Aktif</span>
                <span className="text-xs text-muted">Autentikasi dua faktor sudah aktif untuk akun ini.</span>
              </div>
              <button className="btn btn-secondary" onClick={disableTotp} disabled={totpBusy}>
                {totpBusy ? "Memproses…" : "Nonaktifkan 2FA"}
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 mb-3">
                <span className="tag tag-outline">2FA Nonaktif</span>
                <span className="text-xs text-muted">
                  {session?.role === "owner" ? "Wajib diaktifkan untuk akun Owner (PRD §7.2)." : "Disarankan untuk keamanan akun."}
                </span>
              </div>
              <button className="btn btn-primary" onClick={startTotpSetup}>
                Aktifkan 2FA
              </button>
            </>
          )}
          {totpError && !totpSetup && <div className="text-xs text-accent-700 mt-2">{totpError}</div>}
        </div>

        <div className="card p-0" style={{ gridColumn: "1 / -1" }}>
          <div className="flex justify-between items-baseline px-5 pt-5">
            <div className="card-title">Aktivitas Terbaru (Audit Log)</div>
            <span className="text-xs text-muted">{logsTotal} entri</span>
          </div>
          {logsLoading ? (
            <div className="px-5 py-5 text-sm text-muted">Memuat…</div>
          ) : logsError ? (
            <div className="px-5 py-5 text-sm text-accent-700">{logsError}</div>
          ) : (
            <>
              <table className="table">
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Aksi</th>
                    <th>Entitas</th>
                    <th>Oleh</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-muted text-center py-6">
                        Belum ada aktivitas tercatat.
                      </td>
                    </tr>
                  )}
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td className="text-muted">{formatDateTime(l.createdAt)}</td>
                      <td>{l.action}</td>
                      <td>
                        {l.entityType}
                        {l.entityId ? ` #${l.entityId}` : ""}
                      </td>
                      <td className="text-muted">{l.actor ? `${l.actor.email} (${ROLE_LABELS[l.actor.role]})` : "System"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between items-center px-5 py-3.5">
                <button className="btn btn-ghost" disabled={logsPage <= 1} onClick={() => loadLogs(logsPage - 1)}>
                  &larr; Sebelumnya
                </button>
                <span className="text-xs text-muted">
                  Halaman {logsPage} / {totalLogPages}
                </span>
                <button className="btn btn-ghost" disabled={logsPage >= totalLogPages} onClick={() => loadLogs(logsPage + 1)}>
                  Berikutnya &rarr;
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {showInvite && (
        <Dialog
          title="Tambah Akun Admin"
          onClose={() => setShowInvite(false)}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setShowInvite(false)}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={submitInvite} disabled={inviteSaving}>
                {inviteSaving ? "Menyimpan…" : "Buat Akun"}
              </button>
            </>
          }
        >
          <div className="field">
            <label>Email</label>
            <input className="input" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="nama@kalyaco.id" />
          </div>
          <div className="field">
            <label>Password Sementara (min. 8 karakter)</label>
            <input
              className="input"
              type="password"
              value={invitePassword}
              onChange={(e) => setInvitePassword(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Peran</label>
            <select className="input" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)}>
              <option value="owner">Owner</option>
              <option value="manager">Manager</option>
              <option value="staff">Staff</option>
            </select>
          </div>
          {inviteError && <div className="text-accent-700 text-[13px]">{inviteError}</div>}
        </Dialog>
      )}

      {totpSetup && (
        <Dialog
          title="Aktifkan 2FA"
          onClose={() => setTotpSetup(null)}
          actions={
            <>
              <button className="btn btn-ghost" onClick={() => setTotpSetup(null)}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={confirmTotpSetup} disabled={totpBusy}>
                {totpBusy ? "Memverifikasi…" : "Verifikasi & Aktifkan"}
              </button>
            </>
          }
        >
          <div className="text-[13px]">Pindai kode QR ini dengan aplikasi authenticator (Google Authenticator, Authy, dll):</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrSrc} alt="QR kode 2FA" width={180} height={180} style={{ alignSelf: "center" }} />
          <div className="text-xs text-muted">
            Atau masukkan kunci manual: <span className="font-mono">{totpSetup.secret}</span>
          </div>
          <div className="field">
            <label>Kode 6 digit</label>
            <input
              className="input"
              value={totpToken}
              maxLength={6}
              onChange={(e) => setTotpToken(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
            />
          </div>
          {totpError && <div className="text-accent-700 text-[13px]">{totpError}</div>}
        </Dialog>
      )}
    </div>
  );
}
