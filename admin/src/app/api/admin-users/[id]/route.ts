import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { hashPassword } from "@ndooo/core";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const patchSchema = z.object({
  role: z.enum(["owner", "manager", "staff"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

export const PATCH = withErrorHandling(async (req, ctx) => {
  const session = await requireModule("settings");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;
  const body = patchSchema.parse(await req.json());

  const before = await prisma.adminUser.findUniqueOrThrow({ where: { id: Number(id) } });
  const admin = await prisma.adminUser.update({
    where: { id: Number(id) },
    data: {
      role: body.role,
      isActive: body.isActive,
      passwordHash: body.password ? await hashPassword(body.password) : undefined,
    },
  });

  await logAdminAction({
    session,
    action: "admin_user.updated",
    entityType: "AdminUser",
    entityId: id,
    beforeJson: { role: before.role, isActive: before.isActive },
    afterJson: { role: admin.role, isActive: admin.isActive },
  });
  return NextResponse.json({ admin: { id: admin.id, email: admin.email, role: admin.role, isActive: admin.isActive } });
});

// Nonaktifkan, jangan hard-delete — AdminUser direferensikan AuditLog/InventoryMovement/OrderStatusLog
// sebagai jejak "siapa mengubah apa" (§7.2); menghapus baris merusak riwayat itu.
export const DELETE = withErrorHandling(async (_req, ctx) => {
  const session = await requireModule("settings");
  const { id } = await (ctx as { params: Promise<{ id: string }> }).params;

  const admin = await prisma.adminUser.update({ where: { id: Number(id) }, data: { isActive: false } });
  await logAdminAction({
    session,
    action: "admin_user.deactivated",
    entityType: "AdminUser",
    entityId: id,
    afterJson: { isActive: admin.isActive },
  });
  return NextResponse.json({ ok: true });
});
