-- VRASS: child privacy baseline
-- Apply after 20261023000000_mission_guards.sql.
--
-- WARNING: step 2 overwrites every existing username and cannot be undone.
-- That is intentional: old usernames were copied from email addresses and may
-- contain children's real names.
--
-- 1. New accounts get a random pseudonym instead of the email prefix.
-- 2. Existing usernames are replaced with pseudonyms.
-- 3. Clients can no longer write to profiles.
-- 4. The public leaderboard is closed.
-- 5. A signed-in user can delete their own account and data.

-- ---------------------------------------------------------------------------
-- 1. Pseudonyms
-- ---------------------------------------------------------------------------
create or replace function public.random_pseudonym()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  v_name text;
begin
  loop
    v_name := 'Peneliti-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    exit when not exists (select 1 from public.profiles where username = v_name);
  end loop;
  return v_name;
end;
$$;

revoke all on function public.random_pseudonym() from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, public.random_pseudonym());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Replace existing usernames
-- ---------------------------------------------------------------------------
update public.profiles
set username = public.random_pseudonym()
where username !~ '^Peneliti-[0-9a-f]{8}$';

-- ---------------------------------------------------------------------------
-- 3. Profiles are written by the signup trigger only
-- ---------------------------------------------------------------------------
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
revoke insert, update, delete on public.profiles from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Close the public leaderboard (class leaderboards come later)
-- ---------------------------------------------------------------------------
revoke all on function public.get_leaderboard(integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Account deletion
--    Removing the auth user cascades to profiles, progress, results and
--    achievements.
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
