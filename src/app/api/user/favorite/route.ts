import { NextRequest } from "next/server";
import { ok, fail, requireFields } from "@/lib/response";
import { resolveUser } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { getGame } from "@/lib/data";
import { demoToggleFavorite } from "@/lib/store";

// POST /api/user/favorite  { gameId }  (Authorization: Bearer <token>)
// Toggles a game in the user's favorites list.
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const user = await resolveUser(req);
  if (!user) return fail("Unauthorized", 401);

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON body");
  }
  const missing = requireFields(body, ["gameId"]);
  if (missing) return fail(`Missing field: ${missing}`);

  if (!getGame(String(body.gameId))) return fail("Game not found", 404);
  if (getSupabase()) return fail("Supabase favorites are not implemented", 501);
  const favorites = demoToggleFavorite(user.id, String(body.gameId));
  if (!favorites) return fail("User not found", 404);
  return ok({ favorites });
}
