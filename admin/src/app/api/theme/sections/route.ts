// PRD_1.md §6.2 — reorder & toggle visibilitas section homepage (drag/naik-turun di admin).
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule, logAdminAction } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

const patchSchema = z
  .array(
    z.object({
      id: z.number().int(),
      position: z.number().int(),
      isVisible: z.boolean(),
    })
  )
  .min(1);

export const PATCH = withErrorHandling(async (req) => {
  const session = await requireModule("theme");
  const sections = patchSchema.parse(await req.json());

  const updated = await prisma.$transaction(
    sections.map((s) =>
      prisma.homepageSection.update({
        where: { id: s.id },
        data: { position: s.position, isVisible: s.isVisible },
      })
    )
  );

  await logAdminAction({
    session,
    action: "theme.sections_reordered",
    entityType: "HomepageSection",
    afterJson: updated,
  });
  return NextResponse.json({ sections: updated });
});
