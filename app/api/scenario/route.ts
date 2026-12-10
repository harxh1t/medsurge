import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  parseScenarioSentence,
  clampScenarioParams,
  ScenarioInputSchema,
} from "@/lib/ai/scenario-schema";
import { parseJsonBody } from "@/lib/api/request";
import { resolveViewerSession } from "@/lib/security/session";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { runLocalizedScenario } from "@/lib/services/scenario-service";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
  MAX_AI_INPUT_LENGTH,
} from "@/lib/config/constants";

const ScenarioBodySchema = z
  .object({
    sentence: z.string().trim().max(MAX_AI_INPUT_LENGTH).optional(),
    demandMultiplier: z.number().finite().optional(),
    leadTimeDeltaDays: z.number().finite().optional(),
    affectedAreas: z.array(z.string().trim().max(60)).max(20).optional(),
    horizonDays: z.number().int().finite().optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  const session = await resolveViewerSession(req);
  const rl = checkRateLimit(
    getClientKey(req, "scenario", session.viewerId),
    AI_RATE_LIMIT_MAX,
    AI_RATE_LIMIT_WINDOW_MS
  );
  if (!rl.allowed) return rl.response;

  const parsedBody = await parseJsonBody(req, ScenarioBodySchema);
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
}
