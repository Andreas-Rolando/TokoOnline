// Fetch helper untuk admin API routes (src/app/api/**).
// Route handlers membalas error sebagai { error: string } (lihat src/server/http.ts jsonError()),
// jadi kita parse itu supaya UI bisa menampilkan pesan yang berarti (mis. "INVALID_TRANSITION: paid -> shipped").

export class ApiRequestError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "ApiRequestError";
  }
}

export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // respons kosong (mis. 204) — biarkan body null
  }

  if (!res.ok) {
    const message =
      body && typeof body === "object" && "error" in body
        ? String((body as { error: unknown }).error)
        : `Permintaan gagal (${res.status})`;
    throw new ApiRequestError(res.status, message);
  }

  return body as T;
}
