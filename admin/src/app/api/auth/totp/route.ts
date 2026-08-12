// 2FA (TOTP) — PRD_1.md §7.2 "Owner wajib 2FA (TOTP)" & §13.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { generateTotpSecret, totpProvisioningUri, verifyTotpToken } from "@ndooo/core";
import { requireSession, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

// Mulai setup 2FA: generate secret baru (belum disimpan sampai diverifikasi lewat POST).
export const GET = withErrorHandling(async () => {
  const session = await requireSession();
  const secret = generateTotpSecret();
  const uri = totpProvisioningUri(secret, session.email);
  return NextResponse.json({ secret, uri });
});

const enableSchema = z.object({ secret: z.string().min(16), token: z.string().length(6) });

// Verifikasi kode dari authenticator app, baru aktifkan 2FA di akun.
export const POST = withErrorHandling(async (req) => {
  const session = await requireSession();
  const { secret, token } = enableSchema.parse(await req.json());

  if (!verifyTotpToken(secret, token)) return jsonError(400, "TOTP_INVALID");

  await prisma.adminUser.update({ where: { id: Number(session.sub) }, data: { totpSecret: secret } });
  await logAdminAction({
    session,
    action: "admin_user.totp_enabled",
    entityType: "AdminUser",
    entityId: session.sub,
  });
  return NextResponse.json({ ok: true });
});

// Nonaktifkan 2FA.
export const DELETE = withErrorHandling(async () => {
  const session = await requireSession();
  await prisma.adminUser.update({ where: { id: Number(session.sub) }, data: { totpSecret: null } });
  await logAdminAction({
    session,
    action: "admin_user.totp_disabled",
    entityType: "AdminUser",
    entityId: session.sub,
  });
  return NextResponse.json({ ok: true });
});
