-- Gondola schema. Run once in the Supabase SQL editor.

create extension if not exists pgcrypto;

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner uuid not null references auth.users(id) on delete cascade,
  join_code text not null unique default encode(gen_random_bytes(6), 'hex'),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.trip_members (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Rider',
  role text not null default 'member',
  card jsonb not null default '{}'::jsonb,
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

create table if not exists public.responses (
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  what text not null check (char_length(what) <= 80),
  amount numeric(10,2) not null check (amount > 0),
  cur text not null default 'EUR' check (cur in ('EUR','USD','CHF','GBP','ILS')),
  paid_by uuid not null references auth.users(id) on delete cascade,
  split uuid[] not null,
  created_by uuid not null default auth.uid() references auth.users(id),
  kind text not null default 'expense' check (kind in ('expense','payment')),
  created_at timestamptz not null default now()
);
-- For projects created before payments existed.
alter table public.expenses add column if not exists kind text not null default 'expense' check (kind in ('expense','payment'));

-- Membership check used by every policy (security definer avoids RLS recursion).
create or replace function public.is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from trip_members where trip_id = t and user_id = auth.uid());
$$;

create or replace function public.create_trip(trip_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid; nm text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select coalesce(raw_user_meta_data->>'full_name', split_part(email,'@',1)) into nm from auth.users where id = auth.uid();
  insert into trips(name, owner) values (left(trip_name, 80), auth.uid()) returning id into tid;
  insert into trip_members(trip_id, user_id, display_name, role) values (tid, auth.uid(), coalesce(nm,'Rider'), 'owner');
  return tid;
end $$;

create or replace function public.join_trip(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid; nm text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into tid from trips where join_code = code;
  if tid is null then raise exception 'invalid code'; end if;
  select coalesce(raw_user_meta_data->>'full_name', split_part(email,'@',1)) into nm from auth.users where id = auth.uid();
  insert into trip_members(trip_id, user_id, display_name) values (tid, auth.uid(), coalesce(nm,'Rider'))
    on conflict do nothing;
  return tid;
end $$;

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.responses enable row level security;
alter table public.expenses enable row level security;

drop policy if exists trips_read on public.trips;
create policy trips_read on public.trips for select using (is_member(id));
drop policy if exists trips_edit on public.trips;
create policy trips_edit on public.trips for update using (is_member(id));

drop policy if exists members_read on public.trip_members;
create policy members_read on public.trip_members for select using (is_member(trip_id));
drop policy if exists members_edit on public.trip_members;
create policy members_edit on public.trip_members for update using (is_member(trip_id));

drop policy if exists resp_read on public.responses;
create policy resp_read on public.responses for select using (is_member(trip_id));
drop policy if exists resp_write on public.responses;
create policy resp_write on public.responses for insert with check (user_id = auth.uid() and is_member(trip_id));
drop policy if exists resp_update on public.responses;
create policy resp_update on public.responses for update using (user_id = auth.uid());

drop policy if exists exp_read on public.expenses;
create policy exp_read on public.expenses for select using (is_member(trip_id));
drop policy if exists exp_add on public.expenses;
create policy exp_add on public.expenses for insert with check (is_member(trip_id) and created_by = auth.uid());
drop policy if exists exp_del on public.expenses;
create policy exp_del on public.expenses for delete using (is_member(trip_id));

-- Crew portraits: a private bucket. Files live under <trip id>/..., readable by that trip's members.
insert into storage.buckets (id, name, public) values ('portraits', 'portraits', false) on conflict (id) do nothing;
drop policy if exists portraits_read on storage.objects;
create policy portraits_read on storage.objects for select
  using (bucket_id = 'portraits' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists portraits_write on storage.objects;
create policy portraits_write on storage.objects for insert
  with check (bucket_id = 'portraits' and public.is_member(((storage.foldername(name))[1])::uuid));
drop policy if exists portraits_delete on storage.objects;
create policy portraits_delete on storage.objects for delete
  using (bucket_id = 'portraits' and owner = auth.uid());

-- Images made across the whole site in the last 24 hours, for the site-wide daily cap. Only a count.
create or replace function public.images_today() returns integer
language sql security definer set search_path = public as $$
  select count(*)::int from image_log where created_at > now() - interval '1 day'
$$;
grant execute on function public.images_today() to anon, authenticated;

-- Captaincy: the captain hands the trip to another rider. One captain at a time.
create or replace function public.hand_captain(tid uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from trips where id = tid and owner = auth.uid()) then raise exception 'only the captain can hand over the captaincy'; end if;
  if not exists (select 1 from trip_members where trip_id = tid and user_id = uid) then raise exception 'that rider is not on this trip'; end if;
  update trips set owner = uid where id = tid;
  update trip_members set role = 'member' where trip_id = tid and user_id = auth.uid();
  update trip_members set role = 'owner' where trip_id = tid and user_id = uid;
end $$;

-- Trip management: the captain renames, removes riders or deletes the trip; anyone else can leave.
create or replace function public.remove_member(tid uuid, uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from trips where id = tid and owner = auth.uid()) then raise exception 'only the organizer can remove riders'; end if;
  if uid = auth.uid() then raise exception 'the organizer cannot remove themselves'; end if;
  delete from responses where trip_id = tid and user_id = uid;
  delete from trip_members where trip_id = tid and user_id = uid;
end $$;

create or replace function public.leave_trip(tid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from trips where id = tid and owner = auth.uid()) then raise exception 'the organizer deletes the trip instead'; end if;
  delete from responses where trip_id = tid and user_id = auth.uid();
  delete from trip_members where trip_id = tid and user_id = auth.uid();
end $$;

drop policy if exists trips_delete on public.trips;
create policy trips_delete on public.trips for delete using (owner = auth.uid());

-- Image generation log, for daily limits (it bills the owner's Gemini key).
create table if not exists public.image_log (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'portrait',
  created_at timestamptz not null default now()
);
alter table public.image_log enable row level security;
drop policy if exists imglog_read on public.image_log;
create policy imglog_read on public.image_log for select using (user_id = auth.uid() or is_member(trip_id));
drop policy if exists imglog_add on public.image_log;
create policy imglog_add on public.image_log for insert with check (user_id = auth.uid() and is_member(trip_id));

-- Live updates (safe to run again)
do $$
declare t text;
begin
  foreach t in array array['trips','trip_members','responses','expenses'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- What an invite link shows before sign-up: the trip's name, its captain and the first names of who's in.
-- Anyone with the link can already join, so this shows nothing the link doesn't already open.
create or replace function public.trip_preview(code text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', t.name,
    'captain', (select split_part(m.display_name, ' ', 1) from trip_members m where m.trip_id = t.id and m.user_id = t.owner limit 1),
    'members', coalesce((select json_agg(split_part(m.display_name, ' ', 1) order by m.joined_at) from trip_members m where m.trip_id = t.id), '[]'::json),
    'locked', t.details->>'locked', 'week', t.details->>'week')
  from trips t where t.join_code = code
$$;
grant execute on function public.trip_preview(text) to anon, authenticated;


-- ===== Added Jan 2 2027 (same as supabase/migrations/2027-01-02-spec.sql) =====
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
