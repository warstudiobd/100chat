import { ok } from "@/lib/response";
import { getJackpots } from "@/lib/data";

// GET /api/web/game/jackpot
// Recent "grand prize" win records for the lobby ticker.
export const dynamic = "force-dynamic";

export async function GET() {
  return ok(getJackpots());
}
