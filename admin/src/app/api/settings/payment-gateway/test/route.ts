// "Uji Koneksi" — PRD_1.md §7.1. Validasi server_key lewat Midtrans Core API /v2/balance.
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@ndooo/db";
import { requireModule } from "@/server/auth";
import { withErrorHandling, jsonError } from "@/server/http";

const schema = z.object({ provider: z.string().min(1) });

export const POST = withErrorHandling(async (req) => {
  await requireModule("payment");
  const { provider } = schema.parse(await req.json());

  const config = await prisma.paymentGatewayConfig.findUnique({ where: { provider } });
  if (!config?.serverKey) return jsonError(400, "SERVER_KEY_NOT_SET");

  if (provider !== "midtrans") return jsonError(400, "UNSUPPORTED_PROVIDER");

  const base = config.environment === "production"
    ? "https://api.midtrans.com"
    : "https://api.sandbox.midtrans.com";
  const auth = Buffer.from(`${config.serverKey}:`).toString("base64");

  try {
    const res = await fetch(`${base}/v2/balance`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (res.ok) return NextResponse.json({ ok: true, message: "Koneksi berhasil, server_key valid." });
    return NextResponse.json({ ok: false, message: `Gagal (HTTP ${res.status}) — cek server_key.` });
  } catch (err) {
    return NextResponse.json({ ok: false, message: `Tidak bisa terhubung: ${(err as Error).message}` });
  }
});
