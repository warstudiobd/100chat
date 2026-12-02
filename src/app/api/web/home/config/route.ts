import { ok } from "@/lib/response";
import { getHomeConfig } from "@/lib/data";

// GET /api/web/home/config
// Aggregated lobby payload: brand, hero, social, categories, jackpots, featured.
export const dynamic = "force-dynamic";

export async function GET() {
  return ok(getHomeConfig());
}
