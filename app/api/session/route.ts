import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { withMutation } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { SessionSwitchSchema } from "@/lib/validation/schemas";
import { isKnownViewer, resolveViewerSession, signSessionToken } from "@/lib/security/session";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

function verifyAccessCode(provided: string | undefined, expected: string): boolean {
  if (!provided) return false;
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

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
  return withMutation(
    req,
    SessionSwitchSchema,
    {
      requireSigned: false,
      rateLimit: {
        scope: "session",
        max: SEARCH_RATE_LIMIT_MAX,
        windowMs: SEARCH_RATE_LIMIT_WINDOW_MS,
      },
    },
    ({ body }) => {
      const { viewerId, accessCode } = body;
      if (!isKnownViewer(viewerId)) {
        return errorResponse("INVALID_PERSONA", 400, "Unknown viewer persona");
      }

      const requiredAnalystCode = process.env.DEMO_ACCESS_CODE?.trim();
      if (
        viewerId === "analyst" &&
        requiredAnalystCode &&
        !verifyAccessCode(accessCode, requiredAnalystCode)
      ) {
        return errorResponse(
          "ANALYST_ACCESS_REQUIRED",
          403,
          "Valid DEMO_ACCESS_CODE is required to assume the analyst persona"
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
  );
}
