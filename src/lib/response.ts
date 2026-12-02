import { NextResponse } from "next/server";

// Consistent JSON envelope used across all API routes, matching the shape the
// prototype uses: { code, message, data }.
export function ok<T>(data: T, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ code: 0, message: "success", data, ...extra });
}

export function fail(message: string, status = 400, code = 1) {
  return NextResponse.json({ code, message, data: null }, { status });
}

export function requireFields(
  body: Record<string, unknown> | null,
  fields: string[]
): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return fields[0];
  for (const f of fields) {
    const v = body[f];
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === ""))
      return f;
  }
  return null;
}
