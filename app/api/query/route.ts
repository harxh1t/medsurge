import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { parseNaturalLanguageQuery } from "@/lib/ai/query-schema";
import {
  getRiskMatrix,
  getExpiryBatches,
  getTransferProposals,
  getProcurementPlan,
} from "@/lib/db/repo";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const body = (await req.json()) as { query: string; viewerId?: string };
  const viewerId =
    body.viewerId ||
    cookieStore.get("medsurge_viewer")?.value ||
    "analyst";

  const parsed = await parseNaturalLanguageQuery(body.query || "");
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const f = parsed.filter;
  let rows: Record<string, unknown>[] = [];

  if (f.metric === "stockout") {
    let list = getRiskMatrix(viewerId);
    if (f.criticality) list = list.filter((r) => r.criticality === f.criticality);
    if (f.area) list = list.filter((r) => r.area.toLowerCase() === f.area!.toLowerCase());
    if (f.itemQuery) {
      const iq = f.itemQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r.brand_name.toLowerCase().includes(iq) ||
          r.salt_composition.toLowerCase().includes(iq)
      );
    }
    if (f.maxDaysCover !== undefined) {
      list = list.filter((r) => r.days_of_cover <= f.maxDaysCover!);
    }
    rows = list as unknown as Record<string, unknown>[];
  } else if (f.metric === "expiry") {
    rows = getExpiryBatches(viewerId) as unknown as Record<string, unknown>[];
  } else if (f.metric === "transfers") {
    rows = getTransferProposals(viewerId) as unknown as Record<string, unknown>[];
  } else if (f.metric === "procurement") {
    rows = getProcurementPlan(viewerId) as unknown as Record<string, unknown>[];
  }

  return NextResponse.json({
    viewerId,
    filter: f,
    source: parsed.source,
    rows: rows.slice(0, 25),
  });
}
