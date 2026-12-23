import miningResults from "@/data/mining-results.json";
import { DashboardClient } from "@/components/DashboardClient";
import type { MiningResults } from "@/types/mining";

export default function HomePage() {
  return <DashboardClient data={miningResults as MiningResults} />;
}
