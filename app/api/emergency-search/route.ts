import { NextRequest, NextResponse } from "next/server";
import { withQuery } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { executeEmergencySearch } from "@/lib/services/emergency-service";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

export async function GET(req: NextRequest) {
  return withQuery(
    req,
    {
      requireSigned: true,
      rateLimit: {
        scope: "emergency-search",
        max: SEARCH_RATE_LIMIT_MAX,
        windowMs: SEARCH_RATE_LIMIT_WINDOW_MS,
      },
    },
    ({ session }) => {
      const q = (req.nextUrl.searchParams.get("q") || "").trim();
      const modeParam = req.nextUrl.searchParams.get("mode") || "normal";
      if (modeParam !== "normal" && modeParam !== "emergency") {
        return errorResponse("INVALID_MODE", 400, "Invalid mode parameter");
      }

      if (q.length < 2 || q.length > 100) {
        return errorResponse(
          "INVALID_SEARCH_QUERY",
          400,
          "Specify a medicine brand or salt (2–100 characters). Catalogue browsing is disabled."
        );
      }

      const weightsParam = req.nextUrl.searchParams.get("wDiscount");
      const wDiscount = weightsParam !== null ? Number(weightsParam) : 0.2;
      if (!Number.isFinite(wDiscount) || wDiscount < 0 || wDiscount > 1) {
        return errorResponse("INVALID_WEIGHT", 400, "wDiscount must be between 0 and 1");
      }

      const result = executeEmergencySearch({
        viewerId: session.viewerId,
        query: q,
        mode: modeParam,
        wDiscount,
      });

      if (!result.ok) {
        return errorResponse("EMERGENCY_SEARCH_FAILED", result.statusCode, result.error);
      }
      return NextResponse.json(result.payload);
    }
  );
}
