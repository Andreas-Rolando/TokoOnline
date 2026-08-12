import { cookies, headers } from "next/headers";
import { prisma } from "@ndooo/db";
import {
  ADMIN_SESSION_COOKIE,
  verifySessionToken,
  moduleAllowedForRole,
  writeAuditLog,
  type AdminSessionPayload,
  type ModuleId,
} from "@ndooo/core";
import { ADMIN_SESSION_SECRET } from "./env";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export async function getSession(): Promise<AdminSessionPayload | null> {
  const store = await cookies();
  const token = store.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token, ADMIN_SESSION_SECRET);
}

export async function requireSession(): Promise<AdminSessionPayload> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "UNAUTHENTICATED");
  return session;
}

export async function requireModule(moduleId: ModuleId): Promise<AdminSessionPayload> {
  const session = await requireSession();
  if (!moduleAllowedForRole(moduleId, session.role)) {
    throw new ApiError(403, "FORBIDDEN");
  }
  return session;
}

export async function requestIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}

export async function logAdminAction(input: {
  session: AdminSessionPayload;
  action: string;
  entityType: string;
  entityId?: string | number;
  beforeJson?: unknown;
  afterJson?: unknown;
}) {
  await writeAuditLog(prisma, {
    actorUserId: Number(input.session.sub),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    beforeJson: input.beforeJson,
    afterJson: input.afterJson,
    ipAddress: await requestIp(),
  });
}
