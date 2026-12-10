import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db/client";

export interface ViewerSession {
  viewerId: string;
  isAnalyst: boolean;
  signedDemo: boolean;
  authenticated: boolean;
  mode: "anonymous" | "demo" | "authenticated";
}

const VALID_ID_REGEX = /^[a-z0-9-]{2,64}$/;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const MIN_SECRET_LENGTH = 32;

const globalForSession = globalThis as typeof globalThis & {
  __medsurgeDevSessionSecret?: string;
};

export function getSessionSecret(): string {
  const configured = process.env.MEDSURGE_SESSION_SECRET?.trim();
  if (configured && configured.length >= MIN_SECRET_LENGTH) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `MEDSURGE_SESSION_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters in production`
    );
  }
  if (!globalForSession.__medsurgeDevSessionSecret) {
    globalForSession.__medsurgeDevSessionSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalForSession.__medsurgeDevSessionSecret;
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
  const token = req
    ? req.cookies.get("medsurge_session")?.value
    : (await cookies()).get("medsurge_session")?.value;
  const signedId = verifySessionToken(token);
  if (signedId) {
    return {
      viewerId: signedId,
      isAnalyst: signedId === "analyst",
      signedDemo: true,
      authenticated: false,
      mode: "demo",
    };
  }

  return {
    viewerId: "anonymous",
    isAnalyst: false,
    signedDemo: false,
    authenticated: false,
    mode: "anonymous",
  };
}

/**
 * Resolves the signed demo viewer for SSR pages; defaults to "anonymous" when unsigned
 * so unauthenticated requests never receive facility-scoped data in SSR HTML.
 */
export async function resolvePageViewerId(): Promise<string> {
  const session = await resolveViewerSession();
  return session.signedDemo ? session.viewerId : "anonymous";
}
