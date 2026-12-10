import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db/client";

export interface ViewerSession {
  viewerId: string;
  isAnalyst: boolean;
  authenticated: boolean;
}

const VALID_ID_REGEX = /^[a-z0-9-]{2,64}$/;

function getSessionSecret(): string {
  return (
    process.env.MEDSURGE_SESSION_SECRET ||
    crypto
      .createHash("sha256")
      .update(`medsurge-demo-${process.cwd()}`)
      .digest("hex")
  );
}

export function signSessionToken(viewerId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ v: viewerId, iat: Date.now() }),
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
  const [payload, sig] = token.split(".");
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
      v?: string;
    };
    return typeof parsed.v === "string" && isKnownViewer(parsed.v) ? parsed.v : null;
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
      authenticated: true,
    };
  }

  const queryViewer = req?.nextUrl.searchParams.get("viewer")?.trim();
  if (queryViewer && isKnownViewer(queryViewer)) {
    return {
      viewerId: queryViewer,
      isAnalyst: queryViewer === "analyst",
      authenticated: false,
    };
  }

  const cookieViewer = cookieStore.get("medsurge_viewer")?.value?.trim();
  if (cookieViewer && isKnownViewer(cookieViewer)) {
    return {
      viewerId: cookieViewer,
      isAnalyst: cookieViewer === "analyst",
      authenticated: false,
    };
  }

  return {
    viewerId: "analyst",
    isAnalyst: true,
    authenticated: false,
  };
}
