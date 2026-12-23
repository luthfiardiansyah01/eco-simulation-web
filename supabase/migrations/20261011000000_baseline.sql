-- VRASS: baseline schema
-- The tables, policies and signup trigger the project started with, plus the
-- value checks in schema.sql. Every later migration builds on these, so an empty
-- database needs this first.
--
-- It does nothing when `profiles` already exists. These are the original,
-- permissive policies that later migrations remove; creating them again on a
-- live project would reopen direct writes to progress.

do $baseline$
begin
  if to_regclass('public.profiles') is not null then
    raise notice 'Baseline skipped: public.profiles already exists';
    return;
  end if;

  create table public.profiles (
    id uuid references auth.users(id) on delete cascade primary key,
    username text unique not null,
    created_at timestamptz default now()
  );

  create table public.user_progress (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    region_id text not null,
    current_level integer default 1 check (current_level >= 1),
    completed_levels integer[] default '{}',
    research_points integer default 0 check (research_points >= 0),
    unlocked_items text[] default '{}',
    updated_at timestamptz default now(),
    unique(user_id, region_id)
  );

  create table public.mission_results (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    region_id text not null,
    level integer not null check (level >= 1),
    pollution_final integer,
    biodiversity_final integer,
    trees_planted integer,
    research_points_earned integer,
    completed_at timestamptz default now(),
    constraint mission_results_user_region_level_key unique (user_id, region_id, level)
  );

  alter table public.profiles enable row level security;
  alter table public.user_progress enable row level security;
  alter table public.mission_results enable row level security;

  create policy "Users can read own profile" on public.profiles
    for select using (auth.uid() = id);
  create policy "Users can update own profile" on public.profiles
    for update using (auth.uid() = id);
  create policy "Users can insert own profile" on public.profiles
    for insert with check (auth.uid() = id);
  create policy "Users can read own progress" on public.user_progress
    for select using (auth.uid() = user_id);
  create policy "Users can upsert own progress" on public.user_progress
    for all using (auth.uid() = user_id);
  create policy "Users can read own results" on public.mission_results
    for select using (auth.uid() = user_id);
  create policy "Users can insert own results" on public.mission_results
    for insert with check (auth.uid() = user_id);

  -- Replaced by a collision-safe version in the next migration.
  create or replace function public.handle_new_user()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $fn$
  begin
    insert into public.profiles (id, username)
    values (new.id, split_part(new.email, '@', 1));
    return new;
  end;
  $fn$;

  create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();
end
$baseline$;
