import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE } from "@ndooo/core";
import { withErrorHandling } from "@/server/http";

export const POST = withErrorHandling(async () => {
  const store = await cookies();
  store.delete(ADMIN_SESSION_COOKIE);
  return NextResponse.json({ ok: true });
});
