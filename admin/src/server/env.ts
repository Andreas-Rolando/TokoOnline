function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

// Fallback dev secret supaya `npm run dev` langsung jalan tanpa setup .env dulu.
// WAJIB diganti lewat ADMIN_SESSION_SECRET di .env.local sebelum deploy ke production.
export const ADMIN_SESSION_SECRET = required(
  "ADMIN_SESSION_SECRET",
  "dev-only-insecure-secret-change-me-before-production"
);
