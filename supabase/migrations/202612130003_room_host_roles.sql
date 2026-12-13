-- Automatically register room owners as hosts, and let hosts manage speaker seats.
create or replace function public.add_room_host_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.room_members (room_id, user_id, role, joined_at, left_at)
  values (new.id, new.owner_id, 'host', now(), null)
  on conflict (room_id, user_id) do update
    set role = 'host', left_at = null;
  return new;
end;
$$;

drop trigger if exists add_room_host_member_on_create on public.rooms;
create trigger add_room_host_member_on_create
after insert on public.rooms
for each row execute procedure public.add_room_host_member();

create or replace function public.set_room_member_role(
  p_room_id uuid,
  p_member_id uuid,
  p_role text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_role not in ('cohost', 'speaker', 'listener') then
    raise exception 'invalid role' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.user_id = v_actor
      and m.role = 'host' and m.left_at is null
  ) then
    raise exception 'host permission required' using errcode = '42501';
  end if;
  update public.room_members
  set role = p_role
  where room_id = p_room_id and user_id = p_member_id and left_at is null;
  return found;
end;
$$;

revoke all on function public.add_room_host_member() from public;
revoke all on function public.set_room_member_role(uuid, uuid, text) from public;
grant execute on function public.set_room_member_role(uuid, uuid, text) to authenticated;
