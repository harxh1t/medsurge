import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/api/request";
import { SessionSwitchSchema } from "@/lib/validation/schemas";
import { isKnownViewer, signSessionToken } from "@/lib/security/session";

export async function POST(req: NextRequest) {
  const parsed = await parseJsonBody(req, SessionSwitchSchema);
  if (!parsed.ok) return parsed.response;

  const { viewerId } = parsed.data;
  if (!isKnownViewer(viewerId)) {
    return NextResponse.json({ ok: false, error: "Unknown viewer persona" }, { status: 400 });
  }

  const token = signSessionToken(viewerId);
  const res = NextResponse.json({ ok: true, viewerId });
  res.cookies.set("medsurge_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 86400,
  });
  res.cookies.set("medsurge_viewer", viewerId, {
    httpOnly: false,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 86400,
  });
  return res;
}
