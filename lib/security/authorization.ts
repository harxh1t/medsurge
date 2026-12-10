import { NextResponse } from "next/server";
import type { ViewerSession } from "./session";

export function canActForFacility(
  session: ViewerSession,
  targetNodeId: string
): boolean {
  if ((session.authenticated || session.signedDemo) && session.isAnalyst) return true;
  return session.viewerId === targetNodeId;
}

export function canModifyHold(
  session: ViewerSession,
  hold: { buyer_node: string; vendor_node: string }
): boolean {
  if ((session.authenticated || session.signedDemo) && session.isAnalyst) return true;
  return (
    session.viewerId === hold.buyer_node ||
    session.viewerId === hold.vendor_node
  );
}

export function canApproveTransfer(
  session: ViewerSession,
  proposal: { from_node: string; to_node: string }
): boolean {
  if ((session.authenticated || session.signedDemo) && session.isAnalyst) return true;
  return (
    session.viewerId === proposal.from_node ||
    session.viewerId === proposal.to_node
  );
}

export function forbiddenResponse(message = "Forbidden for current facility"): NextResponse {
  return NextResponse.json({ ok: false, error: message }, { status: 403 });
}
