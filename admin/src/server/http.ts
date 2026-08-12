import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "./auth";

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export function withErrorHandling(
  handler: (req: Request, ctx: unknown) => Promise<NextResponse>
) {
  return async (req: Request, ctx: unknown) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return jsonError(err.status, err.message);
      if (err instanceof ZodError) return jsonError(400, err.issues.map((i) => i.message).join("; "));
      if (err instanceof Error && err.message.startsWith("INSUFFICIENT_STOCK")) {
        return jsonError(409, err.message);
      }
      console.error(err);
      return jsonError(500, "INTERNAL_ERROR");
    }
  };
}
