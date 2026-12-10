import type { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/api/errors";

export function verifyMutationSecurity(req: NextRequest): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  const rawContentType = req.headers.get("content-type") || "";
  const mediaType = rawContentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mediaType !== "application/json") {
    return errorResponse("UNSUPPORTED_MEDIA_TYPE", 415, "Content-Type must be application/json");
  }

  const origin = req.headers.get("origin");
  const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();

  if (!origin) {
    if (secFetchSite === "same-origin") {
      return null;
    }
    return errorResponse(
      "CSRF_ORIGIN_REQUIRED",
      403,
      "Origin or same-origin Sec-Fetch-Site header is required for state-changing requests"
    );
  }

  let expectedHost: string | null = null;
  if (process.env.APP_ORIGIN) {
    try {
      expectedHost = new URL(process.env.APP_ORIGIN).host;
    } catch {
      expectedHost = null;
    }
  }
  if (!expectedHost) {
    expectedHost = req.headers.get("host");
  }
  if (!expectedHost) {
    try {
      expectedHost = req.nextUrl.host;
    } catch {
      expectedHost = null;
    }
  }

  if (expectedHost) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== expectedHost) {
        return errorResponse("CSRF_ORIGIN_MISMATCH", 403, "Cross-origin state-changing request rejected");
      }
    } catch {
      return errorResponse("CSRF_INVALID_ORIGIN", 403, "Invalid Origin header");
    }
  }

  return null;
}
