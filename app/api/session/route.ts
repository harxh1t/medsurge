import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/api/request";
import { SessionSwitchSchema } from "@/lib/validation/schemas";
import { isKnownViewer, resolveViewerSession, signSessionToken } from "@/lib/security/session";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  return NextResponse.json({
    ok: true,
    signed: session.signedDemo || session.authenticated,
    viewerId: session.viewerId,
    mode: session.mode,
  });
}

export async function POST(req: NextRequest) {
  const csrfErr = verifyMutationSecurity(req);
  if (csrfErr) return csrfErr;

  const rl = checkRateLimit(
    getClientKey(req, "session"),
    SEARCH_RATE_LIMIT_MAX,
    SEARCH_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const parsed = await parseJsonBody(req, SessionSwitchSchema);
  if (!parsed.ok) return parsed.response;

  const { viewerId } = parsed.data;
  if (!isKnownViewer(viewerId)) {
    return NextResponse.json(
      { ok: false, error: "Unknown viewer persona", code: "INVALID_PERSONA" },
      { status: 400 }
    );
  }

  const token = signSessionToken(viewerId);
  const res = NextResponse.json({ ok: true, viewerId });
  res.cookies.set("medsurge_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 86400,
  });
  return res;
}
