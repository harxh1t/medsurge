import { NextResponse } from "next/server";
import fs from "node:fs";
import { getDb, getDbPath } from "@/lib/db/client";
import { SEED_VERSION } from "@/lib/config/constants";

export async function GET() {
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    return NextResponse.json(
      { status: "unavailable", seedVersion: SEED_VERSION },
      { status: 503 }
    );
  }

  try {
    const db = getDb();
    const row = db.prepare("SELECT 1 as ok FROM node LIMIT 1").get() as
      | { ok: number }
      | undefined;
    if (!row) {
      return NextResponse.json(
        { status: "unavailable", seedVersion: SEED_VERSION },
        { status: 503 }
      );
    }
  } catch {
    return NextResponse.json(
      { status: "unavailable", seedVersion: SEED_VERSION },
      { status: 503 }
    );
  }

  return NextResponse.json({
    status: "ok",
    seedVersion: SEED_VERSION,
  });
}
