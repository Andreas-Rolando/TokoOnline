// Audit log — PRD_1.md §7.2/§13. Semua aksi sensitif (harga, stok, pajak, status order) wajib tercatat.

import type { Prisma, PrismaClient } from "@ndooo/db";

type Db = PrismaClient | Prisma.TransactionClient;

export async function writeAuditLog(
  db: Db,
  input: {
    actorUserId: number | null;
    action: string;
    entityType: string;
    entityId?: string | number;
    beforeJson?: unknown;
    afterJson?: unknown;
    ipAddress?: string | null;
  }
) {
  return db.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId !== undefined ? String(input.entityId) : undefined,
      beforeJson: input.beforeJson as Prisma.InputJsonValue | undefined,
      afterJson: input.afterJson as Prisma.InputJsonValue | undefined,
      ipAddress: input.ipAddress ?? undefined,
    },
  });
}
