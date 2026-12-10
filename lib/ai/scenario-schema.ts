import { z } from "zod";
import { getGeminiClient, getGeminiModel } from "@/lib/ai/gemini";
import {
  AI_MAX_OUTPUT_TOKENS,
  AI_TIMEOUT_MS,
  MAX_AI_INPUT_LENGTH,
} from "@/lib/config/constants";

export const ScenarioInputSchema = z.object({
  demandMultiplier: z.number().default(1.0),
  leadTimeDeltaDays: z.number().default(0),
  affectedAreas: z.array(z.string()).default(["All"]),
  horizonDays: z.number().default(14),
});

export type ScenarioParams = z.infer<typeof ScenarioInputSchema>;

export function clampScenarioParams(raw: ScenarioParams): {
  params: ScenarioParams;
  clamped: string[];
} {
  const clamped: string[] = [];
  let demandMultiplier = raw.demandMultiplier;
  if (demandMultiplier < 0.5 || demandMultiplier > 3.0) {
    clamped.push(`demandMultiplier (${demandMultiplier} → ${Math.min(3.0, Math.max(0.5, demandMultiplier))})`);
    demandMultiplier = Math.min(3.0, Math.max(0.5, demandMultiplier));
  }

  let leadTimeDeltaDays = Math.round(raw.leadTimeDeltaDays);
  if (leadTimeDeltaDays < -3 || leadTimeDeltaDays > 14) {
    clamped.push(`leadTimeDeltaDays (${leadTimeDeltaDays} → ${Math.min(14, Math.max(-3, leadTimeDeltaDays))})`);
    leadTimeDeltaDays = Math.min(14, Math.max(-3, leadTimeDeltaDays));
  }

  let horizonDays = Math.round(raw.horizonDays);
  if (horizonDays < 7 || horizonDays > 60) {
    clamped.push(`horizonDays (${horizonDays} → ${Math.min(60, Math.max(7, horizonDays))})`);
    horizonDays = Math.min(60, Math.max(7, horizonDays));
  }

  return {
    params: {
      demandMultiplier: Number(demandMultiplier.toFixed(2)),
      leadTimeDeltaDays,
      affectedAreas: raw.affectedAreas.length > 0 ? raw.affectedAreas : ["All"],
      horizonDays,
    },
    clamped,
  };
}

export function deterministicParseScenario(sentence: string): ScenarioParams {
  const s = sentence.toLowerCase();
  let demandMultiplier = 1.0;
  let leadTimeDeltaDays = 0;
  const affectedAreas: string[] = [];

  const multMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:x|times)/);
  const pctMatch = s.match(/\+?\s*(\d+)\s*%/);
  if (multMatch) {
    demandMultiplier = Number(multMatch[1]);
  } else if (pctMatch) {
    demandMultiplier = 1 + Number(pctMatch[1]) / 100;
  } else if (s.includes("outbreak") || s.includes("surge") || s.includes("spike")) {
    demandMultiplier = 1.8;
  }

  const delayMatch = s.match(/(\d+)\s*day/);
  if (s.includes("delay") && delayMatch) {
    leadTimeDeltaDays = Number(delayMatch[1]);
  } else if (s.includes("faster") && delayMatch) {
    leadTimeDeltaDays = -Number(delayMatch[1]);
  }

  for (const area of ["East Bangalore", "Whitefield", "Marathahalli", "KR Puram", "Hebbal", "Yelahanka"]) {
    if (s.includes(area.toLowerCase())) {
      affectedAreas.push(area);
    }
  }

  return {
    demandMultiplier,
    leadTimeDeltaDays,
    affectedAreas: affectedAreas.length > 0 ? affectedAreas : ["All"],
    horizonDays: 14,
  };
}

export async function parseScenarioSentence(
  sentence: string
): Promise<{ ok: true; params: ScenarioParams; clamped: string[]; source: "gemini" | "template" } | { ok: false; error: string }> {
  const trimmed = sentence.trim();
  if (!trimmed || trimmed.length < 3) {
    return { ok: false, error: "Scenario description must be at least 3 characters." };
  }
  if (trimmed.length > MAX_AI_INPUT_LENGTH) {
    return { ok: false, error: `Scenario description must be at most ${MAX_AI_INPUT_LENGTH} characters.` };
  }

  const ai = getGeminiClient();
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: getGeminiModel(),
        contents: `Convert this supply-chain scenario into JSON matching { demandMultiplier: number, leadTimeDeltaDays: number, affectedAreas: string[], horizonDays: number }.\nScenario: ${trimmed}`,
        config: {
          temperature: 0,
          maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
          abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
          responseMimeType: "application/json",
        },
      });
      const raw = res.text?.trim();
      if (raw) {
        const parsed = ScenarioInputSchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          const { params, clamped } = clampScenarioParams(parsed.data);
          return { ok: true, params, clamped, source: "gemini" };
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gemini scenario parse failed";
      console.warn("[medsurge:ai] parseScenarioSentence fallback:", msg);
    }
  }

  const { params, clamped } = clampScenarioParams(deterministicParseScenario(trimmed));
  return { ok: true, params, clamped, source: "template" };
}
