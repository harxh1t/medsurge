import { NextRequest, NextResponse } from "next/server";
import { withMutation, withQuery } from "@/lib/api/route-handler";
import { ExpiryDraftSchema } from "@/lib/validation/schemas";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";
import { draftExpiryAction, listExpiryForViewer } from "@/lib/services/expiry-service";

export async function GET(req: NextRequest) {
  return withQuery(req, { requireSigned: true }, ({ session }) => {
    return NextResponse.json(listExpiryForViewer(session.viewerId));
  });
}

export async function POST(req: NextRequest) {
  return withMutation(
    req,
    ExpiryDraftSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "expiry",
        max: AI_RATE_LIMIT_MAX,
        windowMs: AI_RATE_LIMIT_WINDOW_MS,
      },
    },
    async ({ session, body }) => {
      const result = await draftExpiryAction(session, body);
      return NextResponse.json(result);
    }
  );
}
