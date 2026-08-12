// Akun admin — PRD_1.md §7.2, Owner only.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { hashPassword } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("settings");
  const admins = await prisma.adminUser.findMany({
    select: { id: true, email: true, role: true, isActive: true, totpSecret: true, lastLoginAt: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({
    admins: admins.map((a) => ({ ...a, twoFactorEnabled: !!a.totpSecret, totpSecret: undefined })),
  });
});

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["owner", "manager", "staff"]),
});

export const POST = withErrorHandling(async (req) => {
  const session = await requireModule("settings");
  const body = createSchema.parse(await req.json());

  const existing = await prisma.adminUser.findUnique({ where: { email: body.email } });
  if (existing) return jsonError(409, "EMAIL_ALREADY_EXISTS");

  const passwordHash = await hashPassword(body.password);
  const admin = await prisma.adminUser.create({
    data: { email: body.email, passwordHash, role: body.role, isActive: true },
  });

  await logAdminAction({
    session,
    action: "admin_user.created",
    entityType: "AdminUser",
    entityId: admin.id,
    afterJson: { email: admin.email, role: admin.role },
  });
  return NextResponse.json({ admin: { id: admin.id, email: admin.email, role: admin.role } }, { status: 201 });
});
