import { NextRequest, NextResponse } from "next/server";
import {
  parseScenarioSentence,
  clampScenarioParams,
  ScenarioInputSchema,
} from "@/lib/ai/scenario-schema";
import { parseJsonBody } from "@/lib/api/request";
import { handleApiError } from "@/lib/api/errors";
import { ScenarioRequestSchema } from "@/lib/validation/schemas";
import { resolveViewerSession } from "@/lib/security/session";
import { verifyMutationSecurity } from "@/lib/security/csrf";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { runLocalizedScenario } from "@/lib/services/scenario-service";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
} from "@/lib/config/constants";

export async function POST(req: NextRequest) {
  try {
    const csrfErr = verifyMutationSecurity(req);
    if (csrfErr) return csrfErr;

    const session = await resolveViewerSession(req);
    const rl = checkRateLimit(
      getClientKey(req, "scenario", session.viewerId),
      AI_RATE_LIMIT_MAX,
      AI_RATE_LIMIT_WINDOW_MS
    );
    if (!rl.allowed) return rl.response;

    const parsedBody = await parseJsonBody(req, ScenarioRequestSchema);
    if (!parsedBody.ok) return parsedBody.response;
    const body = parsedBody.data;

    let params;
    let clamped: string[] = [];
    let source: "gemini" | "template" | "manual" = "manual";

    if (body.sentence && body.sentence.trim().length > 0) {
      const parsed = await parseScenarioSentence(body.sentence);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      params = parsed.params;
      clamped = parsed.clamped;
      source = parsed.source;
    } else {
      const raw = ScenarioInputSchema.parse({
        demandMultiplier: body.demandMultiplier ?? 1.0,
        leadTimeDeltaDays: body.leadTimeDeltaDays ?? 0,
        affectedAreas: body.affectedAreas ?? ["All"],
        horizonDays: body.horizonDays ?? 14,
      });
      const res = clampScenarioParams(raw);
      params = res.params;
      clamped = res.clamped;
    }

    const outcome = runLocalizedScenario(params);

    return NextResponse.json({
      params,
      clamped,
      source,
      ...outcome,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
