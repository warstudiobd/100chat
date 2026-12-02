import { ok, fail, requireFields } from "@/lib/response";
import { loginUser } from "@/lib/auth";

// POST /api/user/login  { username, password }
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON body");
  }
  const missing = requireFields(body, ["username", "password"]);
  if (missing) return fail(`Missing field: ${missing}`);

  if (typeof body.username !== "string" || typeof body.password !== "string") return fail("username and password must be strings");
  const result = await loginUser(String(body.username), String(body.password));
  if ("error" in result) return fail(result.error, 401);
  return ok(result, { token: result.token });
}
