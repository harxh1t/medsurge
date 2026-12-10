import { NextRequest, NextResponse } from "next/server";
import { withMutation, withQuery } from "@/lib/api/route-handler";
import { ProcurementOrderSchema } from "@/lib/validation/schemas";
import { AI_RATE_LIMIT_MAX, AI_RATE_LIMIT_WINDOW_MS } from "@/lib/config/constants";
import { listProcurementForViewer, logProcurementOrder } from "@/lib/services/procurement-service";

export async function GET(req: NextRequest) {
  return withQuery(req, { requireSigned: true }, ({ session }) => {
    return NextResponse.json(listProcurementForViewer(session.viewerId));
  });
}

export async function POST(req: NextRequest) {
  return withMutation(
    req,
    ProcurementOrderSchema,
    {
      requireSigned: true,
      rateLimit: {
        scope: "procurement",
        max: AI_RATE_LIMIT_MAX,
        windowMs: AI_RATE_LIMIT_WINDOW_MS,
      },
    },
    async ({ session, body }) => {
      const result = await logProcurementOrder(session, body);
      return NextResponse.json(result);
    }
  );
}
