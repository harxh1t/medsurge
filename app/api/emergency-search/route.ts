import { NextRequest, NextResponse } from "next/server";
import { resolveViewerSession } from "@/lib/security/session";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { executeEmergencySearch } from "@/lib/services/emergency-service";
import { SEARCH_RATE_LIMIT_MAX, SEARCH_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "emergency-search", session.viewerId),
    SEARCH_RATE_LIMIT_MAX,
    SEARCH_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const modeParam = req.nextUrl.searchParams.get("mode") || "normal";
  if (modeParam !== "normal" && modeParam !== "emergency") {
    return NextResponse.json({ error: "Invalid mode parameter" }, { status: 400 });
  }

  if (q.length < 2 || q.length > 100) {
    return NextResponse.json(
      { error: "Specify a medicine brand or salt (2–100 characters). Catalogue browsing is disabled." },
      { status: 400 }
    );
  }

  const weightsParam = req.nextUrl.searchParams.get("wDiscount");
  const wDiscount = weightsParam !== null ? Number(weightsParam) : 0.2;
  if (!Number.isFinite(wDiscount) || wDiscount < 0 || wDiscount > 1) {
    return NextResponse.json({ error: "wDiscount must be between 0 and 1" }, { status: 400 });
  }

  const result = executeEmergencySearch({
    viewerId: session.viewerId,
    query: q,
    mode: modeParam,
    wDiscount,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.statusCode });
  }
  return NextResponse.json(result.payload);
}
