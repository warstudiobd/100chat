import { ok } from "@/lib/response";
import { getCategories } from "@/lib/data";

// GET /api/web/category
// List of lobby navigation categories (tabs).
export const dynamic = "force-dynamic";

export async function GET() {
  return ok(getCategories());
}
