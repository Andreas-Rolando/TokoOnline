// PRD_1.md §6.2/§6.3 — Homepage Section Builder: draft tema aktif + section-nya untuk editor admin.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { requireModule } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  await requireModule("theme");
  const theme = await prisma.theme.findFirst({
    where: { status: "draft" },
    include: { sections: { orderBy: { position: "asc" } } },
  });
  return NextResponse.json({ theme });
});
