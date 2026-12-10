import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { AI_MAX_OUTPUT_TOKENS, AI_TIMEOUT_MS } from "@/lib/config/constants";

export type AiSource = "cache" | "gemini" | "template";

export interface AiPhraseResult {
  text: string;
  source: AiSource;
}

let cacheMap: Record<string, string> | null = null;
let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey: string | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GOOGLE_AI_STUDIO_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiClient = new GoogleGenAI({ apiKey });
    cachedGeminiKey = apiKey;
  }
  return cachedGeminiClient;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
}

function loadCache(): Record<string, string> {
  if (cacheMap) return cacheMap;
  const cachePath = path.join(process.cwd(), "data", "ai-cache.json");
  if (fs.existsSync(cachePath)) {
    try {
      cacheMap = JSON.parse(fs.readFileSync(cachePath, "utf-8")) as Record<string, string>;
      return cacheMap;
    } catch {
      cacheMap = {};
      return cacheMap;
    }
  }
  cacheMap = {};
  return cacheMap;
}

export function hashFactBlock(kind: string, facts: unknown): string {
  return crypto
    .createHash("sha256")
    .update(`${kind}:${JSON.stringify(facts)}`)
    .digest("hex")
    .slice(0, 16);
}

/**
 * Extracts all numeric tokens from text and verifies every one appears in the
 * serialised fact block. Prevents the LLM from inventing or altering any number.
 */
export function validateNumericTokens(text: string, facts: unknown): boolean {
  const factNums = new Set(
    (JSON.stringify(facts).match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n)))
  );
  const textNums = text.match(/\d+(?:\.\d+)?/g) ?? [];
  for (const raw of textNums) {
    const norm = String(Number(raw));
    if (!factNums.has(norm)) {
      return false;
    }
  }
  return true;
}

export async function phraseFromFacts(
  kind: string,
  facts: Record<string, unknown>,
  templateText: string
): Promise<AiPhraseResult> {
  const key = hashFactBlock(kind, facts);
  const cache = loadCache();
  if (cache[key] && validateNumericTokens(cache[key], facts)) {
    return { text: cache[key], source: "cache" };
  }

  const ai = getGeminiClient();
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: getGeminiModel(),
        contents: `Facts JSON:\n${JSON.stringify(facts)}`,
        config: {
          temperature: 0,
          maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
          abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
          systemInstruction:
            "You are a clinical supply-chain phrasing assistant. Phrase ONLY the supplied facts in at most two concise sentences. Do NOT add advice, outside knowledge, or any number not present in the Facts JSON.",
        },
      });
      const candidate = res.text?.trim();
      if (candidate && validateNumericTokens(candidate, facts)) {
        return { text: candidate, source: "gemini" };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gemini request failed";
      console.warn("[medsurge:ai] phraseFromFacts fallback to template:", msg);
    }
  }

  return { text: templateText, source: "template" };
}
