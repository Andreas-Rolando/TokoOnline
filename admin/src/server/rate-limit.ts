// Rate limiter in-memory sederhana — PRD_1.md §13 "rate limiting di login".
// Cukup untuk single-instance MVP. Kalau nanti multi-instance, pindah ke Redis (sudah direncanakan di §11).

const attempts = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}
