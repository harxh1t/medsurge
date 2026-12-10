import { NextRequest, NextResponse } from "next/server";
import { resolveViewerSession } from "@/lib/security/session";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { buildDecisionBrief } from "@/lib/services/decision-service";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";

const SAFE_SUBJECT_REGEX = /^[a-zA-Z0-9_:-]{2,120}$/;

export async function GET(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "decision", session.viewerId),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const viewerId = session.viewerId;
  const subjectType = req.nextUrl.searchParams.get("type") || "risk";
  if (subjectType !== "risk") {
    return NextResponse.json({ error: "Unsupported subject type" }, { status: 400 });
  }

  const defaultId =
    viewerId === "analyst" ? "ret-hebbal-hosp::itm-insulin-1" : `${viewerId}::itm-insulin-1`;
  const subjectId = req.nextUrl.searchParams.get("id") || defaultId;
  if (!SAFE_SUBJECT_REGEX.test(subjectId)) {
    return NextResponse.json({ error: "Invalid subject identifier" }, { status: 400 });
  }

  const payload = await buildDecisionBrief({ viewerId, subjectType, subjectId });
  if (!payload) {
    return NextResponse.json(
      { error: "Evidence not found or outside viewer scope" },
      { status: 404 }
    );
  }

  return NextResponse.json(payload);
}
