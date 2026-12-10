import { NextRequest, NextResponse } from "next/server";
import { withQuery } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { buildDecisionBrief } from "@/lib/services/decision-service";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

const SAFE_SUBJECT_REGEX = /^[a-zA-Z0-9_:-]{2,120}$/;

export async function GET(req: NextRequest) {
  return withQuery(
    req,
    {
      requireSigned: true,
      rateLimit: {
        scope: "decision",
        max: AI_RATE_LIMIT_MAX,
        windowMs: AI_RATE_LIMIT_WINDOW_MS,
      },
    },
    async ({ session }) => {
      const viewerId = session.viewerId;
      const subjectType = req.nextUrl.searchParams.get("type") || "risk";
      if (subjectType !== "risk") {
        return errorResponse("UNSUPPORTED_SUBJECT_TYPE", 400, "Unsupported subject type");
      }

      const defaultId =
        viewerId === "analyst" ? "ret-hebbal-hosp::itm-insulin-1" : `${viewerId}::itm-insulin-1`;
      const subjectId = req.nextUrl.searchParams.get("id") || defaultId;
      if (!SAFE_SUBJECT_REGEX.test(subjectId)) {
        return errorResponse("INVALID_SUBJECT_ID", 400, "Invalid subject identifier");
      }

      const payload = await buildDecisionBrief({ viewerId, subjectType, subjectId });
      if (!payload) {
        return errorResponse("NOT_FOUND", 404, "Evidence not found or outside viewer scope");
      }

      return NextResponse.json(payload);
    }
  );
}
