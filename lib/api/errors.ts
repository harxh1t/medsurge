import { NextResponse } from "next/server";

export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorResponse(
  code: string,
  statusCode: number,
  message: string
): NextResponse {
  return NextResponse.json(
    { ok: false, error: message, code },
    { status: statusCode }
  );
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return errorResponse(err.code, err.statusCode, err.message);
  }
  const msg = err instanceof Error ? err.message : "Unexpected server error";
  console.error("[medsurge:api]", msg);
  return errorResponse("INTERNAL_ERROR", 500, "Internal server error");
}
