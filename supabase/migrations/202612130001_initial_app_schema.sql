-- Initial Lol app schema for Supabase. Durable money state is server-only.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'New member' check (char_length(display_name) between 1 and 48),
  locale text not null default 'en',
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '',
  category text not null default 'Chat',
  is_public boolean not null default true,
  capacity smallint not null default 8 check (capacity between 2 and 50),
  state text not null default 'open' check (state in ('open','closed','suspended')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists rooms_discovery_idx on public.rooms (state, is_public, created_at desc);
create index if not exists rooms_owner_idx on public.rooms (owner_id, created_at desc);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'listener' check (role in ('host','cohost','speaker','listener')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id)
);
create index if not exists room_members_user_idx on public.room_members (user_id, joined_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 2000),
  moderation_state text not null default 'visible' check (moderation_state in ('visible','held','removed')),
  created_at timestamptz not null default now()
);
create index if not exists messages_room_page_idx on public.messages (room_id, created_at desc, id desc);

create table if not exists public.gift_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  icon text not null default '🎁',
  coin_cost integer not null check (coin_cost > 0),
  animation_url text,
  animation_type text not null default 'AUTO' check (animation_type in ('AUTO','SVGA','LOTTIE','GIF','VIDEO','IMAGE')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists gift_catalog_active_idx on public.gift_catalog (is_active, category, sort_order);

create table if not exists public.store_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  item_type text not null,
  price_coins integer not null check (price_coins >= 0),
  duration_days integer check (duration_days is null or duration_days > 0),
  asset_url text,
  style_json jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists store_catalog_active_idx on public.store_catalog (is_active, category, sort_order);

create table if not exists public.wallets (
  user_id uuid primary key references auth.users(id) on delete restrict,
  coin_balance bigint not null default 0 check (coin_balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  delta_coins bigint not null check (delta_coins <> 0),
  reason text not null check (reason in ('purchase','gift_sent','gift_received','store_purchase','refund','adjustment')),
  reference_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists wallet_ledger_user_page_idx on public.wallet_ledger (user_id, created_at desc, id desc);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (provider in ('google_play','paywise')),
  provider_event_id text not null,
  product_id text not null,
  status text not null check (status in ('received','verified','credited','rejected','refunded','revoked')),
  coin_amount bigint not null check (coin_amount > 0),
  currency char(3),
  amount_minor bigint check (amount_minor is null or amount_minor >= 0),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  unique (provider, provider_event_id)
);
create index if not exists payment_events_user_idx on public.payment_events (user_id, created_at desc);

create table if not exists public.user_inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  store_item_id uuid not null references public.store_catalog(id) on delete restrict,
  purchased_at timestamptz not null default now(),
  expires_at timestamptz,
  equipped boolean not null default false,
  unique (user_id, store_item_id)
);
create index if not exists inventory_user_idx on public.user_inventory (user_id, equipped);

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete restrict,
  reported_user_id uuid not null references auth.users(id) on delete restrict,
  room_id uuid references public.rooms(id) on delete set null,
  reason text not null check (char_length(reason) between 2 and 80),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'pending' check (status in ('pending','reviewing','actioned','dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists user_reports_queue_idx on public.user_reports (status, created_at desc);
create index if not exists user_reports_reporter_idx on public.user_reports (reporter_id, created_at desc);

-- Auto-create a profile and empty wallet at signup. Wallet writes remain service-only.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), 'New member'))
  on conflict (id) do nothing;
  insert into public.wallets (user_id, coin_balance)
  values (new.id, 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_lol on auth.users;
create trigger on_auth_user_created_lol after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.gift_catalog enable row level security;
alter table public.store_catalog enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.payment_events enable row level security;
alter table public.user_inventory enable row level security;
alter table public.user_reports enable row level security;

create policy "profiles readable by signed-in users" on public.profiles for select to authenticated using (true);
create policy "users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "public rooms readable" on public.rooms for select to anon, authenticated using (is_public and state = 'open' or owner_id = auth.uid());
create policy "users create own rooms" on public.rooms for insert to authenticated with check (owner_id = auth.uid());
create policy "owners update own rooms" on public.rooms for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "members read own membership" on public.room_members for select to authenticated using (user_id = auth.uid());
create policy "users join as themselves" on public.room_members for insert to authenticated with check (user_id = auth.uid());
create policy "users leave own membership" on public.room_members for delete to authenticated using (user_id = auth.uid());
create policy "room members read chat" on public.messages for select to authenticated using (exists (select 1 from public.room_members m where m.room_id = messages.room_id and m.user_id = auth.uid() and m.left_at is null));
create policy "room members send chat" on public.messages for insert to authenticated with check (sender_id = auth.uid() and exists (select 1 from public.room_members m where m.room_id = messages.room_id and m.user_id = auth.uid() and m.left_at is null));
create policy "active gift catalog readable" on public.gift_catalog for select to anon, authenticated using (is_active);
create policy "active store catalog readable" on public.store_catalog for select to anon, authenticated using (is_active);
create policy "users read own wallet" on public.wallets for select to authenticated using (user_id = auth.uid());
create policy "users read own ledger" on public.wallet_ledger for select to authenticated using (user_id = auth.uid());
create policy "users read own payment events" on public.payment_events for select to authenticated using (user_id = auth.uid());
create policy "users read own inventory" on public.user_inventory for select to authenticated using (user_id = auth.uid());
create policy "users submit reports" on public.user_reports for insert to authenticated with check (reporter_id = auth.uid() and reported_user_id <> auth.uid());
create policy "users read own reports" on public.user_reports for select to authenticated using (reporter_id = auth.uid());

-- No client write policies for wallets, ledger, payment events, inventory, catalog, or moderation status.
-- Privileged changes must go through a trusted API using server-only credentials and transactions.
