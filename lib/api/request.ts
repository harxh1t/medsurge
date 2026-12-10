import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { MAX_JSON_BODY_BYTES } from "@/lib/config/constants";

export async function parseJsonBody<T extends z.ZodTypeAny>(
  req: NextRequest,
  schema: T
): Promise<
  | { ok: true; data: z.infer<T> }
  | { ok: false; response: NextResponse }
> {
  const declaredLen = req.headers.get("content-length");
  if (declaredLen !== null) {
    const parsedLen = Number(declaredLen);
    if (Number.isFinite(parsedLen) && parsedLen > MAX_JSON_BODY_BYTES) {
      return {
        ok: false,
        response: NextResponse.json({ ok: false, error: "Request payload too large" }, { status: 413 }),
      };
    }
  }

  let rawBytes = 0;
  const chunks: Uint8Array[] = [];
  if (req.body) {
    const reader = req.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          rawBytes += value.byteLength;
          if (rawBytes > MAX_JSON_BODY_BYTES) {
            await reader.cancel().catch(() => undefined);
            return {
              ok: false,
              response: NextResponse.json(
                { ok: false, error: "Request payload too large" },
                { status: 413 }
              ),
            };
          }
          chunks.push(value);
        }
      }
    } catch {
      return {
        ok: false,
        response: NextResponse.json({ ok: false, error: "Unable to read request body" }, { status: 400 }),
      };
    }
  }

  const rawText = Buffer.concat(chunks).toString("utf-8");
  if (Buffer.byteLength(rawText, "utf8") > MAX_JSON_BODY_BYTES) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "Request payload too large" }, { status: 413 }),
    };
  }

  let json: unknown;
  try {
    json = rawText.length > 0 ? JSON.parse(rawText) : {};
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "Malformed JSON payload" }, { status: 400 }),
    };
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const detail = issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request body";
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: detail }, { status: 400 }),
    };
  }

  return { ok: true, data: parsed.data };
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
