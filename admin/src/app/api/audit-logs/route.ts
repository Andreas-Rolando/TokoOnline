import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { requireSession } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const GET = withErrorHandling(async (req) => {
  const session = await requireSession();
  if (session.role !== "owner") return jsonError(403, "FORBIDDEN");

  const url = new URL(req.url);
  const entityType = url.searchParams.get("entityType");
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
  const pageSize = Math.min(100, Number(url.searchParams.get("pageSize") ?? "50"));

  const where = entityType ? { entityType } : {};
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { email: true, role: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return NextResponse.json({ logs, total, page, pageSize });
});
