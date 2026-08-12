// Job pelepas reservasi kedaluwarsa — PRD_1.md §3.2. Belum ada BullMQ/Redis di scope ini,
// jadi dipanggil lewat scheduler eksternal (cron OS / Vercel Cron) tiap beberapa menit.
import { NextResponse } from "next/server";
import { prisma } from "@ndooo/db";
import { releaseExpiredReservations } from "@ndooo/core";
import { withErrorHandling, jsonError } from "@/server/http";

export const POST = withErrorHandling(async (req) => {
  const secret = req.headers.get("x-internal-secret");
  if (!secret || secret !== process.env.INTERNAL_JOB_SECRET) {
    return jsonError(401, "UNAUTHORIZED");
  }
  const result = await releaseExpiredReservations(prisma);
  return NextResponse.json({ released: result.count });
});
