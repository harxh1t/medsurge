import { NextRequest, NextResponse } from "next/server";
import {
  parseScenarioSentence,
  clampScenarioParams,
  ScenarioInputSchema,
} from "@/lib/ai/scenario-schema";
import { withMutation } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { ScenarioRequestSchema } from "@/lib/validation/schemas";
import { runLocalizedScenario } from "@/lib/services/scenario-service";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
} from "@/lib/config/constants";

export async function POST(req: NextRequest) {
  return withMutation(
    req,
    ScenarioRequestSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "scenario",
        max: AI_RATE_LIMIT_MAX,
        windowMs: AI_RATE_LIMIT_WINDOW_MS,
      },
    },
    async ({ session, body }) => {
      let params;
      let clamped: string[] = [];
      let source: "gemini" | "template" | "manual" = "manual";

      if (body.sentence && body.sentence.trim().length > 0) {
        const parsed = await parseScenarioSentence(body.sentence);
        if (!parsed.ok) {
          return errorResponse("INVALID_SCENARIO", 400, parsed.error);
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

      const outcome = runLocalizedScenario(params, session.viewerId);

      return NextResponse.json({
        viewerId: session.viewerId,
        params,
        clamped,
        source,
        ...outcome,
      });
    }
  );
}
