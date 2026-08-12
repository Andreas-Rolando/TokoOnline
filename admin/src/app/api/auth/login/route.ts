import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { verifyPassword, verifyTotpToken, signSessionToken, ADMIN_SESSION_COOKIE } from "@ndooo/core";
import { ADMIN_SESSION_SECRET } from "@/server/env";
import { withErrorHandling, jsonError } from "@/server/http";
import { checkRateLimit } from "@/server/rate-limit";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totp: z.string().optional(),
});

export const POST = withErrorHandling(async (req) => {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  const { email, password, totp } = bodySchema.parse(await req.json());

  if (!checkRateLimit(`login:${ip}:${email}`, 5, 5 * 60 * 1000)) {
    return jsonError(429, "TOO_MANY_ATTEMPTS");
  }

  const admin = await prisma.adminUser.findUnique({ where: { email } });
  if (!admin || !admin.isActive) return jsonError(401, "INVALID_CREDENTIALS");

  const validPassword = await verifyPassword(admin.passwordHash, password);
  if (!validPassword) return jsonError(401, "INVALID_CREDENTIALS");

  // Owner wajib 2FA (§7.2)
  if (admin.totpSecret) {
    if (!totp) return jsonError(401, "TOTP_REQUIRED");
    if (!verifyTotpToken(admin.totpSecret, totp)) return jsonError(401, "TOTP_INVALID");
  }

  const token = await signSessionToken(
    { sub: String(admin.id), email: admin.email, role: admin.role },
    ADMIN_SESSION_SECRET
  );

  await prisma.adminUser.update({ where: { id: admin.id }, data: { lastLoginAt: new Date() } });

  const store = await cookies();
  store.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 60 * 60,
  });

  return NextResponse.json({ id: admin.id, email: admin.email, role: admin.role });
});
