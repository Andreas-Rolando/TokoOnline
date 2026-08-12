// Auth admin — PRD_1.md §7.2 & §13. Password Argon2id, sesi JWT httpOnly, TOTP untuk Owner.

import { hash, verify } from "@node-rs/argon2";
import { SignJWT, jwtVerify } from "jose";
import * as OTPAuth from "otpauth";
import type { AdminRole } from "./rbac";

const ARGON2ID_OPTS = {
  algorithm: 2 as const, // Argon2id
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2ID_OPTS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}

export type AdminSessionPayload = {
  sub: string; // admin user id
  email: string;
  role: AdminRole;
};

const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 jam

function getSecretKey(secret: string) {
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: AdminSessionPayload,
  secret: string
): Promise<string> {
  return new SignJWT({ email: payload.email, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey(secret));
}

export async function verifySessionToken(
  token: string,
  secret: string
): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(secret));
    if (!payload.sub || !payload.role || !payload.email) return null;
    return {
      sub: payload.sub as string,
      email: payload.email as string,
      role: payload.role as AdminRole,
    };
  } catch {
    return null;
  }
}

export const ADMIN_SESSION_COOKIE = "ndooo_admin_session";

// ─────────────────────────────────────────────────────────────
// TOTP (Owner wajib 2FA — §7.2)
// ─────────────────────────────────────────────────────────────

export function generateTotpSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export function totpProvisioningUri(secret: string, email: string, issuer = "NDOOO Admin"): string {
  const totp = new OTPAuth.TOTP({
    issuer,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
  return totp.toString();
}

export function verifyTotpToken(secret: string, token: string): boolean {
  const totp = new OTPAuth.TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
  // window: 1 = toleransi ±30 detik untuk clock drift
  return totp.validate({ token, window: 1 }) !== null;
}
