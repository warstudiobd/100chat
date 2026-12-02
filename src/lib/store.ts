import type { PublicUser, Wallet } from "./types";
import { randomBytes, randomUUID } from "crypto";

// ─────────────────────────────────────────────────────────────
// Demo-only in-memory user store.
//
// This exists so the /api/user/* endpoints return realistic responses with
// ZERO configuration (useful for the live preview and local dev). In
// production, set the NEXT_PUBLIC_SUPABASE_* env vars and these endpoints
// delegate to Supabase Auth + the `profiles` / `wallets` tables instead.
//
// NOTE: module-level state resets when the server process restarts.
// ─────────────────────────────────────────────────────────────

export interface DemoUserRecord extends PublicUser {
  password: string;
  token: string;
}

// Share one store across Next.js route bundles in a single local process.
const shared = globalThis as typeof globalThis & { __lobbyDemoStore?: { users: Map<string, DemoUserRecord>; tokens: Map<string, string> } };
const state = shared.__lobbyDemoStore ??= { users: new Map(), tokens: new Map() };
const { users, tokens } = state;

function makeToken(): string {
  return randomBytes(32).toString("hex");
}

function seedDemoUser() {
  const id = "demo-user";
  const token = makeToken();
  const wallet: Wallet = { balance: 1000, bonus: 250, currency: "BDT" };
  const user: DemoUserRecord = {
    id,
    username: "demo",
    password: "demo1234",
    token,
    favorites: ["flyx", "super-s"],
    createdAt: new Date().toISOString(),
    wallet,
  };
  users.set(id, user);
  tokens.set(token, id);
}

if (!users.has("demo-user")) seedDemoUser();

function publicView(u: DemoUserRecord): PublicUser {
  return {
    id: u.id,
    username: u.username,
    favorites: u.favorites,
    createdAt: u.createdAt,
    wallet: u.wallet,
  };
}

export function demoRegister(username: string, password: string): PublicUser | null {
  const uname = username.trim().toLowerCase();
  if (!uname || Array.from(users.values()).some(u => u.username === uname)) return null;
  const id = randomUUID();
  const token = makeToken();
  const user: DemoUserRecord = {
    id,
    username: uname,
    password,
    token,
    favorites: [],
    createdAt: new Date().toISOString(),
    wallet: { balance: 0, bonus: 0, currency: "BDT" },
  };
  users.set(id, user);
  tokens.set(token, id);
  return publicView(user);
}

export function demoLogin(username: string, password: string): PublicUser | null {
  const uname = username.trim().toLowerCase();
  for (const u of users.values()) {
    if (u.username === uname && u.password === password) return publicView(u);
  }
  return null;
}

export function demoTokenForUser(userId: string): string | null {
  return users.get(userId)?.token ?? null;
}

export function demoGetUserByToken(token: string): PublicUser | null {
  const id = tokens.get(token);
  if (!id) return null;
  const u = users.get(id);
  return u ? publicView(u) : null;
}

export function demoGetUserById(id: string): PublicUser | null {
  const u = users.get(id);
  return u ? publicView(u) : null;
}

export function demoToggleFavorite(userId: string, gameId: string): string[] | null {
  const u = users.get(userId);
  if (!u) return null;
  const idx = u.favorites.indexOf(gameId);
  if (idx >= 0) u.favorites.splice(idx, 1);
  else u.favorites.push(gameId);
  return u.favorites;
}

/** Extract a bearer token from an Authorization header. */
export function tokenFromHeader(auth: string | null): string | null {
  if (!auth) return null;
  const [scheme, token] = auth.split(" ");
  if (scheme.toLowerCase() === "bearer" && token) return token;
  return auth || null;
}
