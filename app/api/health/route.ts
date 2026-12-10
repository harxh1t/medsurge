import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "@/lib/db/client";

export async function GET() {
  const dbPath = path.join(process.cwd(), "medsurge.db");
  const dbExists = fs.existsSync(dbPath);
  const rowCounts: Record<string, number> = {};

  if (dbExists) {
    try {
      const db = getDb();
      for (const t of ["node", "item", "batch", "stock", "sales_weekly", "risk", "transfer_proposal"]) {
        const r = db.prepare(`SELECT COUNT(*) as c FROM ${t}`).get() as { c: number };
        rowCounts[t] = r.c;
      }
    } catch {
      // Schema not initialized yet
    }
  }

  return NextResponse.json({
    status: "ok",
    seedVersion: "20261209",
    dbExists,
    apiKeyPresent: Boolean(process.env.GOOGLE_AI_STUDIO_API_KEY),
    rowCounts,
  });
}
