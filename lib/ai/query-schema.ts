import { z } from "zod";
import { getGeminiClient, getGeminiModel } from "@/lib/ai/gemini";
import {
  AI_MAX_OUTPUT_TOKENS,
  AI_TIMEOUT_MS,
  MAX_AI_INPUT_LENGTH,
} from "@/lib/config/constants";

export const QueryFilterSchema = z.object({
  metric: z.enum(["stockout", "expiry", "transfers", "procurement"]).default("stockout"),
  criticality: z.enum(["V", "E", "N"]).optional(),
  area: z.string().max(40).optional(),
  itemQuery: z.string().max(60).optional(),
  maxDaysCover: z.number().min(0).max(90).optional(),
});

export type QueryFilter = z.infer<typeof QueryFilterSchema>;

export function deterministicParseQuery(input: string): QueryFilter {
  const q = input.toLowerCase();
  const filter: QueryFilter = { metric: "stockout" };

  if (q.includes("expir")) filter.metric = "expiry";
  else if (q.includes("transfer") || q.includes("redistribut")) filter.metric = "transfers";
  else if (q.includes("procur") || q.includes("order") || q.includes("purchase")) {
    filter.metric = "procurement";
  }

  if (q.includes("vital")) filter.criticality = "V";
  else if (q.includes("essential")) filter.criticality = "E";

  const daysMatch = q.match(/(\d+)\s*day/);
  if (daysMatch) {
    filter.maxDaysCover = Math.min(90, Math.max(0, Number(daysMatch[1])));
  } else if (q.includes("run out") || q.includes("stockout")) {
    filter.maxDaysCover = 7;
  }

  const areas = [
    "Hebbal",
    "Yelahanka",
    "Whitefield",
    "Marathahalli",
    "Koramangala",
    "Indiranagar",
    "Jayanagar",
    "KR Puram",
  ];
  for (const a of areas) {
    if (q.includes(a.toLowerCase())) {
      filter.area = a;
      break;
    }
  }

  if (q.includes("insulin")) filter.itemQuery = "insulin";
  else if (q.includes("rabies")) filter.itemQuery = "rabies";
  else if (q.includes("paracetamol") || q.includes("dolo")) filter.itemQuery = "paracetamol";
  else if (q.includes("azithro")) filter.itemQuery = "azithro";

  return QueryFilterSchema.parse(filter);
}

export async function parseNaturalLanguageQuery(
  input: string
): Promise<{ ok: true; filter: QueryFilter; source: "gemini" | "template" } | { ok: false; error: string }> {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length < 3) {
    return { ok: false, error: "Query must be at least 3 characters." };
  }
  if (trimmed.length > MAX_AI_INPUT_LENGTH) {
    return { ok: false, error: `Query must be at most ${MAX_AI_INPUT_LENGTH} characters.` };
  }
  // Reject explicit SQL injection attempts outside whitelist
  if (/\b(select|drop|delete|insert|update|union)\b/i.test(trimmed)) {
    return {
      ok: false,
      error: "Rejected: natural-language query accepts filter intent only, never raw SQL.",
    };
  }

  const ai = getGeminiClient();
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: getGeminiModel(),
        contents: `Translate this pharmacy supply question into a JSON object matching { metric: "stockout"|"expiry"|"transfers"|"procurement", criticality?: "V"|"E"|"N", area?: string, itemQuery?: string, maxDaysCover?: number }. Return JSON only.\nQuestion: ${trimmed}`,
        config: {
          temperature: 0,
          maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
          abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
          responseMimeType: "application/json",
        },
      });
      const raw = res.text?.trim();
      if (raw) {
        const parsed = QueryFilterSchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          return { ok: true, filter: parsed.data, source: "gemini" };
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gemini query parse failed";
      console.warn("[medsurge:ai] parseNaturalLanguageQuery fallback:", msg);
    }
  }

  return { ok: true, filter: deterministicParseQuery(trimmed), source: "template" };
}
