import { ok, fail } from "@/lib/response";
import { listGames } from "@/lib/data";
import type { CategoryKey } from "@/lib/types";

// GET /api/web/game/list?category=slots&search=fly&page=1&pageSize=20
// Paginated, filterable game catalogue.
export const dynamic = "force-dynamic";

const VALID: CategoryKey[] = [
  "best",
  "slots",
  "mini",
  "sports",
  "live",
  "cards",
  "fishing",
  "recent",
  "favorite",
];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "all";
  const search = searchParams.get("search") || undefined;
  const page = Number(searchParams.get("page") || "1");
  const pageSize = Number(searchParams.get("pageSize") || "20");

  if (category !== "all" && !VALID.includes(category as CategoryKey)) {
    return fail(`Unknown category: ${category}`, 404);
  }

  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 60) {
    return fail("page and pageSize must be positive integers; pageSize must not exceed 60", 400);
  }
  const result = listGames({ category, search, page, pageSize });
  return ok(result.items, {
    category: result.category,
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
}
