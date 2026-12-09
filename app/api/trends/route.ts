import { NextResponse } from "next/server";
import { getTrendData } from "@/lib/db/trends";

export async function GET() {
  const data = getTrendData();
  return NextResponse.json(data);
}
