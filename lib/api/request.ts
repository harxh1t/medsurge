import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { MAX_JSON_BODY_BYTES } from "@/lib/config/constants";
import { errorResponse } from "@/lib/api/errors";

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
        response: errorResponse("PAYLOAD_TOO_LARGE", 413, "Request payload too large"),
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
              response: errorResponse("PAYLOAD_TOO_LARGE", 413, "Request payload too large"),
            };
          }
          chunks.push(value);
        }
      }
    } catch {
      return {
        ok: false,
        response: errorResponse("INVALID_BODY", 400, "Unable to read request body"),
      };
    }
  }

  const rawText = Buffer.concat(chunks).toString("utf-8");
  if (Buffer.byteLength(rawText, "utf8") > MAX_JSON_BODY_BYTES) {
    return {
      ok: false,
      response: errorResponse("PAYLOAD_TOO_LARGE", 413, "Request payload too large"),
    };
  }

  let json: unknown;
  try {
    json = rawText.length > 0 ? JSON.parse(rawText) : {};
  } catch {
    return {
      ok: false,
      response: errorResponse("MALFORMED_JSON", 400, "Malformed JSON payload"),
    };
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const detail = issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid request body";
    return {
      ok: false,
      response: errorResponse("VALIDATION_ERROR", 400, detail),
    };
  }

  return { ok: true, data: parsed.data };
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
