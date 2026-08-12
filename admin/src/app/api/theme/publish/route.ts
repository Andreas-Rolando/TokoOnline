// PRD_1.md §6.3 — Draft & Publish: owner/manager edit draft, baru publish memindahkannya ke
// storefront. Tidak pernah edit produksi langsung, jadi ini cuma flip status + timestamp.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

export const POST = withErrorHandling(async () => {
  const session = await requireModule("theme");

  const draft = await prisma.theme.findFirst({ where: { status: "draft" } });
  if (!draft) return jsonError(404, "Tidak ada draft tema untuk dipublish");

  const published = await prisma.theme.update({
    where: { id: draft.id },
    data: { status: "published", publishedAt: new Date() },
  });

  await logAdminAction({
    session,
    action: "theme.published",
    entityType: "Theme",
    entityId: published.id,
    beforeJson: draft,
    afterJson: published,
  });
  return NextResponse.json({ theme: published });
});
