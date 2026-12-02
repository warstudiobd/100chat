import type { NextRequest } from "next/server";
import { getSupabase } from "./supabase";
import {
  demoGetUserByToken,
  demoLogin as demoLoginStore,
  demoRegister as demoRegisterStore,
  demoTokenForUser,
  tokenFromHeader,
} from "./store";
import type { PublicUser } from "./types";

// Resolve the authenticated user from the request's Authorization header.
// Uses Supabase Auth when configured, otherwise the in-memory demo store.
export async function resolveUser(req: NextRequest): Promise<PublicUser | null> {
  const token = tokenFromHeader(req.headers.get("authorization"));
  if (!token) return null;

  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.auth.getUser(token);
    if (!error && data.user) {
      // In production, hydrate profile/wallet from your tables here.
      return {
        id: data.user.id,
        username:
          (data.user.user_metadata?.username as string) ||
          data.user.email ||
          data.user.id,
        favorites: (data.user.user_metadata?.favorites as string[]) || [],
        createdAt: data.user.created_at,
        wallet: { balance: 0, bonus: 0, currency: "BDT" },
      };
    }
    return null;
  }

  return process.env.NODE_ENV === "development" ? demoGetUserByToken(token) : null;
}

// Create a user. Returns the public user + bearer token.
export async function registerUser(
  username: string,
  password: string
): Promise<{ user: PublicUser; token: string } | { error: string }> {
  const supabase = getSupabase();
  if (supabase) {
    const email = `${username.trim().toLowerCase()}@f111.local`;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { username: username.trim().toLowerCase() } },
    });
    if (error) return { error: error.message };
    if (!data.session) return { error: "Confirmation required" };
    return {
      user: {
        id: data.user!.id,
        username: username.trim().toLowerCase(),
        favorites: [],
        createdAt: data.user!.created_at,
        wallet: { balance: 0, bonus: 0, currency: "BDT" },
      },
      token: data.session.access_token,
    };
  }
  if (process.env.NODE_ENV !== "development") return { error: "Authentication is not configured" };
  const user = demoRegisterStore(username, password);
  if (!user) return { error: "Username already taken" };
  return { user, token: demoTokenForUser(user.id) || "" };
}

export async function loginUser(
  username: string,
  password: string
): Promise<{ user: PublicUser; token: string } | { error: string }> {
  const supabase = getSupabase();
  if (supabase) {
    const email = `${username.trim().toLowerCase()}@f111.local`;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) return { error: error?.message || "Invalid credentials" };
    return {
      user: {
        id: data.user!.id,
        username: username.trim().toLowerCase(),
        favorites: (data.user!.user_metadata?.favorites as string[]) || [],
        createdAt: data.user!.created_at,
        wallet: { balance: 0, bonus: 0, currency: "BDT" },
      },
      token: data.session.access_token,
    };
  }
  if (process.env.NODE_ENV !== "development") return { error: "Authentication is not configured" };
  const user = demoLoginStore(username, password);
  if (!user) return { error: "Invalid credentials" };
  return { user, token: demoTokenForUser(user.id) || "" };
}
