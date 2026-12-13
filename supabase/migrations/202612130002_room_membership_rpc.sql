-- Enforce room capacity atomically; clients may only join/leave through RPC.
drop policy if exists "users join as themselves" on public.room_members;
drop policy if exists "users leave own membership" on public.room_members;

create or replace function public.join_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_capacity integer;
  v_state text;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select r.capacity, r.state into v_capacity, v_state
  from public.rooms r where r.id = p_room_id for update;
  if not found or v_state <> 'open' then
    return false;
  end if;

  if exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.user_id = v_user_id and m.left_at is null
  ) then
    return true;
  end if;

  select count(*) into v_count from public.room_members m
  where m.room_id = p_room_id and m.left_at is null;
  if v_count >= v_capacity then
    return false;
  end if;

  insert into public.room_members (room_id, user_id, role, joined_at, left_at)
  values (p_room_id, v_user_id, 'listener', now(), null)
  on conflict (room_id, user_id) do update
    set role = 'listener', joined_at = excluded.joined_at, left_at = null;
  return true;
end;
$$;

create or replace function public.leave_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  update public.room_members
  set left_at = now()
  where room_id = p_room_id and user_id = v_user_id and left_at is null;
  return found;
end;
$$;

revoke all on function public.join_room(uuid) from public;
revoke all on function public.leave_room(uuid) from public;
grant execute on function public.join_room(uuid) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
