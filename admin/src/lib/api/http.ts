// Tipis wrapper fetch untuk halaman admin (promo/pengiriman/pembayaran/pajak/pengaturan).
// Sengaja terpisah dari src/lib/data.ts & types.ts (dua file itu masih dipakai/di-edit
// modul lain secara paralel) — lihat catatan scope di instruksi task.

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiRequestError";
  }
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await parseJson(res);
  if (!res.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof (body as { error: unknown }).error === "string"
        ? (body as { error: string }).error
        : `HTTP ${res.status}`;
    throw new ApiRequestError(res.status, message);
  }
  return body as T;
}

export function apiErrorMessage(err: unknown): string {
  if (err instanceof ApiRequestError) return err.message;
  if (err instanceof Error) return err.message;
  return "Terjadi kesalahan tak terduga.";
}
