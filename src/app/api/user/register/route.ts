import { ok, fail, requireFields } from "@/lib/response";
import { registerUser } from "@/lib/auth";

// POST /api/user/register  { username, password }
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
  const username = String(body.username);
  const password = String(body.password);
  if (!/^[a-zA-Z0-9_]{3,32}$/.test(username)) return fail("Username must be 3–32 letters, digits or underscores", 422);
  if (password.length < 6 || password.length > 128) return fail("Password must be at least 6 characters", 422);

  const result = await registerUser(username, password);
  if ("error" in result) return fail(result.error, 409);
  return ok(result, { token: result.token });
}
