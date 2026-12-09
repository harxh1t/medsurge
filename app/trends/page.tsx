import { getTrendData } from "@/lib/db/trends";
import { TrendsClient } from "./TrendsClient";

export const dynamic = "force-dynamic";

export default function TrendsPage() {
  const data = getTrendData();
  return <TrendsClient data={data} />;
}
