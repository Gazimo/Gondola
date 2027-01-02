-- Gondola, Jan 2 2027: run once in Supabase (SQL Editor). Safe to run again.
-- 1) Each rider edits only their own card. The captain can rename riders. Nobody changes a role
--    except through hand_captain. 2) The trip's activity list. 3) A record of sent emails.
-- 4) The invite preview (also for signed-in riders), now with the trip's length.

-- 1. Permissions on trip_members
create or replace function public.is_owner(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from trips where id = t and owner = auth.uid())
$$;

drop policy if exists members_edit on public.trip_members;
create policy members_edit on public.trip_members for update
  using (user_id = auth.uid() or is_owner(trip_id))
  with check (user_id = auth.uid() or is_owner(trip_id));

create or replace function public.guard_member_update() returns trigger
language plpgsql as $$
begin
  if new.role is distinct from old.role and coalesce(current_setting('gondola.role_change', true), '') <> 'on' then
    raise exception 'A rider''s role only changes when the captain hands over the captaincy';
  end if;
  if new.trip_id is distinct from old.trip_id or new.user_id is distinct from old.user_id then
    raise exception 'A rider can''t move to another trip';
  end if;
  if auth.uid() is not null and auth.uid() is distinct from old.user_id and new.card is distinct from old.card then
    raise exception 'Only the rider edits their own card';
  end if;
  return new;
end $$;
drop trigger if exists guard_member_update on public.trip_members;
create trigger guard_member_update before update on public.trip_members
  for each row execute function public.guard_member_update();

create or replace function public.hand_captain(tid uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from trips where id = tid and owner = auth.uid()) then raise exception 'only the captain can hand over the captaincy'; end if;
  if not exists (select 1 from trip_members where trip_id = tid and user_id = uid) then raise exception 'that rider is not on this trip'; end if;
  perform set_config('gondola.role_change', 'on', true);
  update trips set owner = uid where id = tid;
  update trip_members set role = 'member' where trip_id = tid and user_id = auth.uid();
  update trip_members set role = 'owner' where trip_id = tid and user_id = uid;
end $$;

-- 1b. On trips, any rider can update the plan (bookings live there), but only hand_captain moves the captaincy,
--     and the invite code never changes.
create or replace function public.guard_trip_update() returns trigger
language plpgsql as $$
begin
  if new.owner is distinct from old.owner and coalesce(current_setting('gondola.role_change', true), '') <> 'on' then
    raise exception 'The captain changes only through hand_captain';
  end if;
  if new.join_code is distinct from old.join_code then raise exception 'The invite code can''t change'; end if;
  return new;
end $$;
drop trigger if exists guard_trip_update on public.trips;
create trigger guard_trip_update before update on public.trips
  for each row execute function public.guard_trip_update();

-- 2. Activity: who joined, answered, vetoed, locked, booked
create table if not exists public.trip_events (
  id bigserial primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid not null,
  kind text not null check (char_length(kind) <= 20),
  data jsonb not null default '{}'::jsonb
);
create index if not exists trip_events_trip_at on public.trip_events(trip_id, at desc);
alter table public.trip_events enable row level security;
drop policy if exists events_read on public.trip_events;
create policy events_read on public.trip_events for select using (is_member(trip_id));
drop policy if exists events_add on public.trip_events;
create policy events_add on public.trip_events for insert with check (actor = auth.uid() and is_member(trip_id));
do $$ begin
  alter publication supabase_realtime add table public.trip_events;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- 3. Emails sent per trip (kind -> when or which lock), written only by the server
alter table public.trips add column if not exists mailed jsonb not null default '{}'::jsonb;

-- 4. Invite preview, with the trip's length
create or replace function public.trip_preview(code text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', t.name,
    'captain', (select split_part(m.display_name, ' ', 1) from trip_members m where m.trip_id = t.id and m.user_id = t.owner limit 1),
    'members', coalesce((select json_agg(split_part(m.display_name, ' ', 1) order by m.joined_at) from trip_members m where m.trip_id = t.id), '[]'::json),
    'locked', t.details->>'locked', 'week', t.details->>'week', 'nights', t.details->>'nights')
  from trips t where t.join_code = code
$$;
grant execute on function public.trip_preview(text) to anon, authenticated;
