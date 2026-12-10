import type { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "@/lib/api/errors";

interface Bucket {
  count: number;
  resetAt: number;
}

const MAX_RATE_LIMIT_BUCKETS = 5000;
const buckets = new Map<string, Bucket>();

export function getClientIp(req: NextRequest): string {
  if (process.env.TRUST_PROXY === "1") {
    const realIp =
      req.headers.get("x-real-ip")?.trim() ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (realIp) return realIp;
  }
  return req.headers.get("host")?.split(":")[0] || "local";
}

export function getClientKey(req: NextRequest, scope: string, signedViewerId?: string): string {
  const clientIp = getClientIp(req);
  if (!signedViewerId || signedViewerId === "anonymous") {
    return `${scope}:ip:${clientIp}`;
  }
  return `${scope}:${signedViewerId}:${clientIp}`;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: true } | { allowed: false; response: NextResponse } {
  const now = Date.now();
  if (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
    if (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey) buckets.delete(oldestKey);
    }
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (current.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    const response = errorResponse("RATE_LIMITED", 429, "Rate limit exceeded. Please retry shortly.");
    response.headers.set("Retry-After", String(retryAfterSec));
    return {
      allowed: false,
      response,
    };
  }

  current.count += 1;
  return { allowed: true };
}
