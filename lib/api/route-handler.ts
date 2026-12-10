import type { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { handleApiError } from "@/lib/api/errors";
import { parseJsonBody } from "@/lib/api/request";
import { isSignedSession, unauthorizedResponse } from "@/lib/security/authorization";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { resolveViewerSession, type ViewerSession } from "@/lib/security/session";

export interface RouteSecurityOptions {
  requireSigned?: boolean;
  rateLimit?: {
    scope: string;
    max: number;
    windowMs: number;
  };
}

async function authorizeAndRateLimit(
  req: NextRequest,
  options: RouteSecurityOptions
): Promise<{ ok: true; session: ViewerSession } | { ok: false; response: NextResponse }> {
  const session = await resolveViewerSession(req);
  if (options.requireSigned !== false && !isSignedSession(session)) {
    return { ok: false, response: unauthorizedResponse() };
  }

  if (options.rateLimit) {
    const rl = checkRateLimit(
      getClientKey(req, options.rateLimit.scope, session.viewerId),
      options.rateLimit.max,
      options.rateLimit.windowMs
    );
    if (!rl.allowed) return { ok: false, response: rl.response };
  }

  return { ok: true, session };
}

export async function withQuery(
  req: NextRequest,
  options: RouteSecurityOptions,
  handler: (ctx: { req: NextRequest; session: ViewerSession }) => Promise<NextResponse> | NextResponse
): Promise<NextResponse> {
  try {
    const auth = await authorizeAndRateLimit(req, options);
    if (!auth.ok) return auth.response;
    return await handler({ req, session: auth.session });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function withMutation<T extends z.ZodTypeAny>(
  req: NextRequest,
  schema: T,
  options: RouteSecurityOptions,
  handler: (ctx: {
    req: NextRequest;
    session: ViewerSession;
    body: z.infer<T>;
  }) => Promise<NextResponse> | NextResponse
): Promise<NextResponse> {
  const csrfErr = verifyMutationSecurity(req);
  if (csrfErr) return csrfErr;

  try {
    const auth = await authorizeAndRateLimit(req, options);
    if (!auth.ok) return auth.response;

    const parsed = await parseJsonBody(req, schema);
    if (!parsed.ok) return parsed.response;

    return await handler({ req, session: auth.session, body: parsed.data });
  } catch (err) {
    return handleApiError(err);
  }
}
