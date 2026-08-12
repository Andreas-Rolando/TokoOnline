import { NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { withErrorHandling } from "@/server/http";

export const GET = withErrorHandling(async () => {
  const session = await getSession();
  if (!session) return NextResponse.json({ session: null }, { status: 200 });
  return NextResponse.json({ session });
});
