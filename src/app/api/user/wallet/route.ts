import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/response";
import { resolveUser } from "@/lib/auth";

// GET /api/user/wallet  (Authorization: Bearer <token>)
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await resolveUser(req);
  if (!user) return fail("Unauthorized", 401);
  return ok(user.wallet);
}
