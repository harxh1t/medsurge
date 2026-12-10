import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db/client";

export interface ViewerSession {
  viewerId: string;
  isAnalyst: boolean;
  signedDemo: boolean;
  authenticated: boolean;
  mode: "demo" | "authenticated";
}

const VALID_ID_REGEX = /^[a-z0-9-]{2,64}$/;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

let ephemeralSecret: string | null = null;

function getSessionSecret(): string {
  const configured = process.env.MEDSURGE_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!ephemeralSecret) {
    ephemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralSecret;
}

export function signSessionToken(viewerId: string, ttlMs = SESSION_TTL_MS): string {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({ v: viewerId, iat: now, exp: now + ttlMs }),
    "utf-8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8")) as {
      v?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.v !== "string" ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= Date.now() || parsed.iat > Date.now() + 60_000) {
      return null;
    }
    return isKnownViewer(parsed.v) ? parsed.v : null;
  } catch {
    return null;
  }
}

export function isKnownViewer(viewerId: string): boolean {
  if (!VALID_ID_REGEX.test(viewerId)) return false;
  if (viewerId === "analyst") return true;
  try {
    const db = getDb();
    const row = db.prepare("SELECT id FROM node WHERE id = ?").get(viewerId) as
      | { id: string }
      | undefined;
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function resolveViewerSession(req?: NextRequest): Promise<ViewerSession> {
  const cookieStore = await cookies();
  const signedId = verifySessionToken(cookieStore.get("medsurge_session")?.value);
  if (signedId) {
    return {
      viewerId: signedId,
      isAnalyst: signedId === "analyst",
      signedDemo: true,
      authenticated: false,
      mode: "demo",
    };
  }

  const queryViewer = req?.nextUrl.searchParams.get("viewer")?.trim();
  if (queryViewer && isKnownViewer(queryViewer)) {
    return {
      viewerId: queryViewer,
      isAnalyst: queryViewer === "analyst",
      signedDemo: false,
      authenticated: false,
      mode: "demo",
    };
  }

  const cookieViewer = cookieStore.get("medsurge_viewer")?.value?.trim();
  if (cookieViewer && isKnownViewer(cookieViewer)) {
    return {
      viewerId: cookieViewer,
      isAnalyst: cookieViewer === "analyst",
      signedDemo: false,
      authenticated: false,
      mode: "demo",
    };
  }

  return {
    viewerId: "analyst",
    isAnalyst: true,
    signedDemo: false,
    authenticated: false,
    mode: "demo",
  };
}
