import { NextRequest, NextResponse } from "next/server";
import { parseNaturalLanguageQuery, type QueryFilter } from "@/lib/ai/query-schema";
import { withMutation } from "@/lib/api/route-handler";
import { errorResponse } from "@/lib/api/errors";
import { QueryRequestSchema } from "@/lib/validation/schemas";
import { getDb } from "@/lib/db/client";
import {
  AI_RATE_LIMIT_MAX,
  AI_RATE_LIMIT_WINDOW_MS,
  MAX_QUERY_RESULTS,
} from "@/lib/config/constants";
import {
  appendAuditLog,
  getRiskMatrix,
  getExpiryBatches,
  getTransferProposals,
  getProcurementPlan,
} from "@/lib/db/repo";

type QueryableRow = {
  area?: string;
  criticality?: string;
  brand_name?: string;
  salt_composition?: string;
  days_of_cover?: number;
};

const METRIC_LOADERS: Record<QueryFilter["metric"], (viewerId: string) => QueryableRow[]> = {
  stockout: (v) => getRiskMatrix(v),
  expiry: (v) => getExpiryBatches(v),
  transfers: (v) => getTransferProposals(v),
  procurement: (v) => getProcurementPlan(v),
};

function applyCommonFilters(rows: QueryableRow[], f: QueryFilter): QueryableRow[] {
  const iq = f.itemQuery?.toLowerCase();
  const areaLower = f.area?.toLowerCase();
  return rows.filter((row) => {
    if (f.criticality && row.criticality !== f.criticality) return false;
    if (areaLower && row.area?.toLowerCase() !== areaLower) return false;
    if (iq) {
      const brandMatch = row.brand_name?.toLowerCase().includes(iq) ?? false;
      const saltMatch = row.salt_composition?.toLowerCase().includes(iq) ?? false;
      if (!brandMatch && !saltMatch) return false;
    }
    if (
      f.metric === "stockout" &&
      f.maxDaysCover !== undefined &&
      (row.days_of_cover ?? Infinity) > f.maxDaysCover
    ) {
      return false;
    }
    return true;
  });
}

export async function POST(req: NextRequest) {
  return withMutation(
    req,
    QueryRequestSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "query",
        max: AI_RATE_LIMIT_MAX,
        windowMs: AI_RATE_LIMIT_WINDOW_MS,
      },
    },
    async ({ session, body }) => {
      const viewerId = session.isAnalyst ? body.viewerId || session.viewerId : session.viewerId;

      const parsed = await parseNaturalLanguageQuery(body.query);
      if (!parsed.ok) {
        return errorResponse("INVALID_NL_QUERY", 400, parsed.error);
      }

      if (session.isAnalyst && body.viewerId && body.viewerId !== session.viewerId) {
        appendAuditLog(getDb(), session.viewerId, "analyst_scoped_query", "viewer", body.viewerId, {
          metric: parsed.filter.metric,
        });
      }

      const loader = METRIC_LOADERS[parsed.filter.metric];
      const rows = applyCommonFilters(loader(viewerId), parsed.filter);

      return NextResponse.json({
        viewerId,
        filter: parsed.filter,
        source: parsed.source,
        rows: rows.slice(0, MAX_QUERY_RESULTS),
      });
    }
  );
}
