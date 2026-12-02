-- =====================================================================
-- F111 iGaming clone — Supabase schema
-- Run in the Supabase SQL editor (or `supabase db push`).
-- Mirrors the data layer in src/lib/data.ts.
-- =====================================================================

-- Extensions
create extension if not exists "pgcrypto";

-- ── Categories (lobby tabs) ──────────────────────────────────────────
create table if not exists public.categories (
  key        text primary key,        -- best | slots | mini | sports | live | cards | fishing | recent | favorite
  code       text not null,
  name_bn    text not null,
  name_en    text not null,
  icon       text,
  sort_order int  not null default 0,
  active     boolean not null default true
);

-- ── Games ────────────────────────────────────────────────────────────
create table if not exists public.games (
  id          text primary key,
  name_bn     text not null,
  name_en     text not null,
  category    text not null references public.categories(key),
  provider    text not null,
  thumbnail   text,
  hot         boolean not null default false,
  new         boolean not null default false,
  rtp         numeric(5,2),
  status      text not null default 'active',   -- active | maintenance
  launched_at timestamptz not null default now()
);
create index if not exists games_category_idx on public.games (category);

-- ── Profiles (1:1 with auth.users) ──────────────────────────────────
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  username   text unique not null,
  created_at timestamptz not null default now()
);

-- ── Wallets ──────────────────────────────────────────────────────────
create table if not exists public.wallets (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  balance   numeric(14,2) not null default 0,
  bonus     numeric(14,2) not null default 0,
  currency  text not null default 'BDT',
  updated_at timestamptz not null default now()
);

-- ── Transactions (deposits / withdrawals / bets / wins) ─────────────
create table if not exists public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null,   -- deposit | withdraw | bet | win | bonus
  amount      numeric(14,2) not null,
  currency    text not null default 'BDT',
  status      text not null default 'pending', -- pending | completed | failed
  ref         text,
  created_at  timestamptz not null default now()
);
create index if not exists tx_user_idx on public.transactions (user_id, created_at desc);

-- ── Jackpots (grand prize records) ──────────────────────────────────
create table if not exists public.jackpots (
  id        uuid primary key default gen_random_uuid(),
  game      text not null,
  player    text not null,      -- masked, e.g. "5***74win"
  amount    numeric(14,2) not null,
  currency  text not null default 'BDT',
  created_at timestamptz not null default now()
);

-- ── Favorites ───────────────────────────────────────────────────────
create table if not exists public.favorites (
  user_id  uuid not null references auth.users(id) on delete cascade,
  game_id  text not null references public.games(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, game_id)
);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles    enable row level security;
alter table public.wallets     enable row level security;
alter table public.transactions enable row level security;
alter table public.favorites   enable row level security;
alter table public.jackpots    enable row level security;
-- categories & games are public-read
alter table public.categories  enable row level security;
alter table public.games       enable row level security;

-- Public read on catalogue + jackpots
create policy "public read categories" on public.categories for select using (true);
create policy "public read games"      on public.games      for select using (true);
create policy "public read jackpots"   on public.jackpots   for select using (true);

-- Profiles: a user sees/edits only their own row
create policy "self read profile"  on public.profiles for select using (auth.uid() = id);
create policy "self update profile" on public.profiles for update using (auth.uid() = id);

-- Wallets: a user sees only their own wallet
create policy "self read wallet"   on public.wallets  for select using (auth.uid() = user_id);

-- Transactions: a user sees only their own
create policy "self read tx"      on public.transactions for select using (auth.uid() = user_id);

-- Favorites: a user manages only their own
create policy "self fav all"      on public.favorites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Triggers: auto-create profile + wallet on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username)
    values (new.id, coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)))
    on conflict (id) do nothing;
  insert into public.wallets (user_id, currency)
    values (new.id, 'BDT') on conflict do nothing;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
