-- EcoSim — full schema for a fresh Supabase project.
-- Existing projects: apply the migrations in supabase/migrations/ in filename order
-- instead of re-running this file.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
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
  unique (user_id, region_id)
);

create table public.mission_results (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  region_id text not null,
  level integer not null check (level >= 1),
  pollution_final integer,
  biodiversity_final integer,
  water_quality_final integer,
  fish_population_final integer,
  trees_planted integer,
  drones_deployed integer,
  research_points_earned integer,
  completed_at timestamptz default now(),
  constraint mission_results_user_region_level_key unique (user_id, region_id, level)
);

-- Server-side source of truth for mission objectives, rewards, and cooldowns.
-- Keep in sync with src/data/regions.ts.
create table public.mission_catalog (
  region_id text not null,
  level integer not null check (level >= 1),
  research_points integer not null check (research_points >= 0),
  min_completion_seconds integer not null default 30 check (min_completion_seconds >= 0),
  pollution_max integer check (pollution_max between 0 and 100),
  biodiversity_min integer check (biodiversity_min between 0 and 100),
  water_quality_min integer check (water_quality_min between 0 and 100),
  fish_population_min integer check (fish_population_min between 0 and 100),
  trees_min integer check (trees_min >= 0),
  drones_min integer check (drones_min >= 0),
  primary key (region_id, level)
);

create index mission_results_user_completed_idx
  on public.mission_results (user_id, completed_at desc);

create table public.achievements (
  id text primary key,
  title text not null,
  description text not null,
  icon text not null default '🏆',
  condition_type text not null
    check (condition_type in ('trees_planted', 'pollution_below', 'missions_completed', 'research_points')),
  condition_value integer not null check (condition_value >= 0),
  created_at timestamptz not null default now()
);

create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.mission_results enable row level security;
alter table public.mission_catalog enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;

create policy "Users can read own profile" on public.profiles
  for select using (auth.uid() = id);

-- Profiles are written by the signup trigger only.

create policy "Users can read own progress" on public.user_progress
  for select using (auth.uid() = user_id);

-- Progress writes go through the security-definer complete_mission RPC.

create policy "Users can read own results" on public.mission_results
  for select using (auth.uid() = user_id);

-- Mission results are written only by the security-definer complete_mission RPC.
-- mission_catalog has no client policies; it is read by that RPC.

create policy "Achievements are readable by everyone" on public.achievements
  for select using (true);

create policy "Users can read own achievements" on public.user_achievements
  for select using (auth.uid() = user_id);

create policy "Users can insert own achievements" on public.user_achievements
  for insert with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Grants (Supabase roles)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on public.mission_catalog from anon, authenticated;
revoke insert, update, delete on public.mission_results from anon, authenticated;
revoke insert, update, delete on public.user_progress from anon, authenticated;

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.user_progress to authenticated;
grant select on public.mission_results to authenticated;
grant select on public.achievements to anon, authenticated;
grant select, insert on public.user_achievements to authenticated;

-- ---------------------------------------------------------------------------
-- Achievement catalog
-- ---------------------------------------------------------------------------
insert into public.achievements (id, title, description, icon, condition_type, condition_value)
values
  ('first-mission',  'First Steps',     'Selesaikan misi pertamamu',              '🌱', 'missions_completed', 1),
  ('river-keeper',   'River Keeper',    'Selesaikan 2 misi pemulihan sungai',     '🌿', 'missions_completed', 2),
  ('tree-planter',   'Tree Planter',    'Tanam 50 pohon',                         '🌳', 'trees_planted', 50),
  ('forest-guardian','Forest Guardian', 'Tanam 100 pohon',                        '🌲', 'trees_planted', 100),
  ('clean-river',    'Clean River',     'Turunkan polusi hingga 20% atau kurang', '💧', 'pollution_below', 20),
  ('researcher',     'Researcher',      'Kumpulkan 250 research points',          '🔬', 'research_points', 250),
  ('lead-researcher','Lead Researcher', 'Kumpulkan 1000 research points',         '🏆', 'research_points', 1000);

-- ---------------------------------------------------------------------------
-- Mission catalog
-- ---------------------------------------------------------------------------
insert into public.mission_catalog (
  region_id, level, research_points, min_completion_seconds,
  pollution_max, biodiversity_min, water_quality_min,
  fish_population_min, trees_min, drones_min
) values
  ('west-java', 1, 250, 30, 20, null, null, 60, 50, null),
  ('west-java', 2, 400, 30, null, 60, null, null, 100, 5);

-- ---------------------------------------------------------------------------
-- Signup trigger
-- New accounts get a random pseudonym, never anything taken from the email.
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Atomic mission completion
-- ---------------------------------------------------------------------------
create or replace function public.complete_mission(
  p_region_id text,
  p_level integer,
  p_pollution integer,
  p_biodiversity integer,
  p_water_quality integer,
  p_fish_population integer,
  p_trees integer,
  p_drones integer
)
returns public.user_progress
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mission public.mission_catalog%rowtype;
  v_existing public.user_progress;
  v_progress public.user_progress;
  v_completed integer[];
  v_award integer;
  v_already_completed boolean;
  v_last_completed timestamptz;
  v_wait_seconds integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_level < 1 then
    raise exception 'Invalid mission level: %', p_level using errcode = '22023';
  end if;

  select *
  into v_mission
  from public.mission_catalog
  where region_id = p_region_id and level = p_level;

  if not found then
    raise exception 'Unknown mission: % level %', p_region_id, p_level using errcode = '22023';
  end if;

  if p_pollution is null or p_pollution < 0 or p_pollution > 100
     or p_biodiversity is null or p_biodiversity < 0 or p_biodiversity > 100
     or p_water_quality is null or p_water_quality < 0 or p_water_quality > 100
     or p_fish_population is null or p_fish_population < 0 or p_fish_population > 100
     or p_trees is null or p_trees < 0 or p_trees > 100000
     or p_drones is null or p_drones < 0 or p_drones > 100000 then
    raise exception 'Invalid mission stats' using errcode = '22023';
  end if;

  if v_mission.pollution_max is not null and p_pollution > v_mission.pollution_max then
    raise exception 'Mission objective not met: pollution % exceeds %', p_pollution, v_mission.pollution_max using errcode = 'P0001';
  end if;
  if v_mission.biodiversity_min is not null and p_biodiversity < v_mission.biodiversity_min then
    raise exception 'Mission objective not met: biodiversity % is below %', p_biodiversity, v_mission.biodiversity_min using errcode = 'P0001';
  end if;
  if v_mission.water_quality_min is not null and p_water_quality < v_mission.water_quality_min then
    raise exception 'Mission objective not met: water quality % is below %', p_water_quality, v_mission.water_quality_min using errcode = 'P0001';
  end if;
  if v_mission.fish_population_min is not null and p_fish_population < v_mission.fish_population_min then
    raise exception 'Mission objective not met: fish population % is below %', p_fish_population, v_mission.fish_population_min using errcode = 'P0001';
  end if;
  if v_mission.trees_min is not null and p_trees < v_mission.trees_min then
    raise exception 'Mission objective not met: trees % is below %', p_trees, v_mission.trees_min using errcode = 'P0001';
  end if;
  if v_mission.drones_min is not null and p_drones < v_mission.drones_min then
    raise exception 'Mission objective not met: drones % is below %', p_drones, v_mission.drones_min using errcode = 'P0001';
  end if;

  select *
  into v_existing
  from public.user_progress
  where user_id = v_uid and region_id = p_region_id
  for update;

  v_completed := coalesce(v_existing.completed_levels, '{}'::integer[]);

  if p_level > 1 and not ((p_level - 1) = any(v_completed)) then
    raise exception 'Level % must be completed first', p_level - 1 using errcode = 'P0001';
  end if;

  v_already_completed := p_level = any(v_completed);

  if v_already_completed then
    -- Replays are idempotent and never award points again.
    v_award := 0;
  else
    -- Limit the completion rate across all missions. This catches clients that
    -- submit fabricated progress for several levels in quick succession.
    select max(completed_at)
    into v_last_completed
    from public.mission_results
    where user_id = v_uid;

    if v_last_completed is not null
       and v_last_completed > now() - make_interval(secs => v_mission.min_completion_seconds) then
      v_wait_seconds := greatest(
        1,
        ceil(extract(epoch from (
          v_last_completed
          + make_interval(secs => v_mission.min_completion_seconds)
          - now()
        )))::integer
      );
      raise exception 'Mission completion rate limit exceeded; wait % seconds', v_wait_seconds using errcode = 'P0001';
    end if;

    v_award := v_mission.research_points;
    v_completed := array_append(v_completed, p_level);
  end if;

  select coalesce(array_agg(distinct lvl order by lvl), '{}'::integer[])
  into v_completed
  from unnest(v_completed) as t(lvl)
  where lvl is not null;

  insert into public.mission_results (
    user_id, region_id, level, pollution_final, biodiversity_final,
    water_quality_final, fish_population_final, trees_planted,
    drones_deployed, research_points_earned
  ) values (
    v_uid, p_region_id, p_level, p_pollution, p_biodiversity,
    p_water_quality, p_fish_population, p_trees,
    p_drones, v_award
  )
  on conflict (user_id, region_id, level) do update set
    pollution_final = excluded.pollution_final,
    biodiversity_final = excluded.biodiversity_final,
    water_quality_final = excluded.water_quality_final,
    fish_population_final = excluded.fish_population_final,
    trees_planted = excluded.trees_planted,
    drones_deployed = excluded.drones_deployed,
    research_points_earned = greatest(
      coalesce(mission_results.research_points_earned, 0),
      excluded.research_points_earned
    );

  insert into public.user_progress (
    user_id, region_id, current_level, completed_levels,
    research_points, unlocked_items, updated_at
  ) values (
    v_uid, p_region_id, greatest(p_level + 1, 1), v_completed,
    v_award, '{}', now()
  )
  on conflict (user_id, region_id) do update set
    current_level = greatest(user_progress.current_level, excluded.current_level),
    completed_levels = v_completed,
    research_points = coalesce(user_progress.research_points, 0) + v_award,
    updated_at = now()
  returning * into v_progress;

  return v_progress;
end;
$$;

revoke all on function public.complete_mission(
  text, integer, integer, integer, integer, integer, integer, integer
) from public;
grant execute on function public.complete_mission(
  text, integer, integer, integer, integer, integer, integer, integer
) to authenticated;

-- ---------------------------------------------------------------------------
-- Public single-player leaderboard
-- Closed to clients: a global public ranking is not suitable for children.
-- Kept for the class leaderboard planned later.
-- ---------------------------------------------------------------------------
create or replace function public.get_leaderboard(p_limit integer default 50)
returns table (
  rank bigint,
  username text,
  total_points bigint,
  missions_completed bigint,
  achievements_count bigint,
  regions_count bigint,
  is_current_user boolean
)
language sql
security definer
set search_path = public
stable
as $$
  with stats as (
    select
      p.id,
      p.username,
      coalesce(sum(up.research_points), 0)::bigint as total_points,
      coalesce(sum(coalesce(cardinality(up.completed_levels), 0)), 0)::bigint as missions_completed,
      coalesce(count(*) filter (where coalesce(cardinality(up.completed_levels), 0) > 0), 0)::bigint as regions_count,
      (
        select count(*)::bigint
        from public.user_achievements ua
        where ua.user_id = p.id
      ) as achievements_count
    from public.profiles p
    left join public.user_progress up on up.user_id = p.id
    group by p.id, p.username
  ),
  ranked as (
    select
      s.*,
      row_number() over (
        order by
          s.total_points desc,
          s.missions_completed desc,
          s.achievements_count desc,
          s.regions_count desc,
          lower(s.username) asc,
          s.id asc
      ) as position
    from stats s
  )
  select
    r.position as rank,
    r.username,
    r.total_points,
    r.missions_completed,
    r.achievements_count,
    r.regions_count,
    coalesce(r.id = auth.uid(), false) as is_current_user
  from ranked r
  where r.position <= greatest(1, least(coalesce(p_limit, 50), 100))
     or (auth.uid() is not null and r.id = auth.uid())
  order by r.position
$$;

revoke all on function public.get_leaderboard(integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Account deletion
-- Removing the auth user cascades to profiles, progress, results and
-- achievements.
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

-- ===========================================================================
-- Roles, schools and classes (same as migrations/20261224000000_roles_classes.sql)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.schools (
  id uuid default gen_random_uuid() primary key,
  name text not null check (length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists role text not null default 'student'
    check (role in ('student', 'teacher', 'viewer', 'admin')),
  add column if not exists school_id uuid references public.schools(id) on delete set null;

create table if not exists public.classes (
  id uuid default gen_random_uuid() primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

-- Join codes live apart from classes so that only the teacher can read them.
create table if not exists public.class_codes (
  class_id uuid primary key references public.classes(id) on delete cascade,
  code text not null unique
);

create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create index if not exists classes_teacher_idx on public.classes (teacher_id);
create index if not exists class_members_student_idx on public.class_members (student_id);

-- ---------------------------------------------------------------------------
-- Policy helpers
-- Security definer so policies can look across tables without recursing. Each
-- one only answers a question about the caller.
-- ---------------------------------------------------------------------------
create or replace function public.my_school_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select school_id from public.profiles where id = auth.uid()
$$;

-- Requires the teacher role as well as ownership, so demotion removes access.
create or replace function public.teaches_class(p_class_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.classes c
    join public.profiles p on p.id = c.teacher_id
    where c.id = p_class_id and c.teacher_id = auth.uid() and p.role = 'teacher'
  )
$$;

create or replace function public.teaches_student(p_student_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.class_members m
    where m.student_id = p_student_id and public.teaches_class(m.class_id)
  )
$$;

create or replace function public.in_class(p_class_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.class_members
    where class_id = p_class_id and student_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------------------
-- Class writes
-- ---------------------------------------------------------------------------
create or replace function public.create_class(p_name text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_class_id uuid;
  v_code text;
begin
  select * into v_profile from public.profiles where id = auth.uid();

  if v_profile.role is distinct from 'teacher' or v_profile.school_id is null then
    raise exception 'Only a teacher assigned to a school can create a class' using errcode = '42501';
  end if;

  insert into public.classes (school_id, teacher_id, name)
  values (v_profile.school_id, v_profile.id, btrim(p_name))
  returning id into v_class_id;

  loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.class_codes where code = v_code);
  end loop;
  insert into public.class_codes (class_id, code) values (v_class_id, v_code);

  return v_class_id;
end;
$$;

create or replace function public.join_class(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_role text;
  v_class_id uuid;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role is distinct from 'student' then
    raise exception 'Only a student can join a class' using errcode = '42501';
  end if;

  select class_id into v_class_id
  from public.class_codes
  where code = upper(btrim(p_code));

  if v_class_id is null then
    raise exception 'Unknown class code' using errcode = '22023';
  end if;

  insert into public.class_members (class_id, student_id)
  values (v_class_id, auth.uid())
  on conflict do nothing;

  return v_class_id;
end;
$$;

-- The class teacher can remove a student, and a student can leave.
create or replace function public.remove_class_member(p_class_id uuid, p_student_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null
     or (p_student_id is distinct from auth.uid() and not public.teaches_class(p_class_id)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  delete from public.class_members
  where class_id = p_class_id and student_id = p_student_id;
end;
$$;

revoke all on function
  public.my_school_id(),
  public.teaches_class(uuid),
  public.teaches_student(uuid),
  public.in_class(uuid),
  public.create_class(text),
  public.join_class(text),
  public.remove_class_member(uuid, uuid)
from public, anon;

grant execute on function
  public.my_school_id(),
  public.teaches_class(uuid),
  public.teaches_student(uuid),
  public.in_class(uuid),
  public.create_class(text),
  public.join_class(text),
  public.remove_class_member(uuid, uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.classes enable row level security;
alter table public.class_codes enable row level security;
alter table public.class_members enable row level security;

revoke all on public.schools, public.classes, public.class_codes, public.class_members
  from anon, authenticated;
grant select on public.schools, public.classes, public.class_codes, public.class_members
  to authenticated;

drop policy if exists "Staff read own school" on public.schools;
create policy "Staff read own school" on public.schools
  for select to authenticated using (id = public.my_school_id());

drop policy if exists "Teachers and members read classes" on public.classes;
create policy "Teachers and members read classes" on public.classes
  for select to authenticated using (public.teaches_class(id) or public.in_class(id));

drop policy if exists "Teachers read class codes" on public.class_codes;
create policy "Teachers read class codes" on public.class_codes
  for select to authenticated using (public.teaches_class(class_id));

drop policy if exists "Read own membership or own class" on public.class_members;
create policy "Read own membership or own class" on public.class_members
  for select to authenticated
  using (student_id = auth.uid() or public.teaches_class(class_id));

drop policy if exists "Teachers read their students" on public.profiles;
create policy "Teachers read their students" on public.profiles
  for select to authenticated using (public.teaches_student(id));

drop policy if exists "Teachers read student progress" on public.user_progress;
create policy "Teachers read student progress" on public.user_progress
  for select to authenticated using (public.teaches_student(user_id));

drop policy if exists "Teachers read student results" on public.mission_results;
create policy "Teachers read student results" on public.mission_results
  for select to authenticated using (public.teaches_student(user_id));

drop policy if exists "Teachers read student achievements" on public.user_achievements;
create policy "Teachers read student achievements" on public.user_achievements
  for select to authenticated using (public.teaches_student(user_id));

-- ===========================================================================
-- Mission attempts (same as migrations/20261225000000_mission_attempts.sql)
-- ===========================================================================

alter table public.mission_catalog
  add column if not exists starting_credits integer not null default 0,
  add column if not exists starting_energy integer not null default 0;

update public.mission_catalog set starting_credits = 2000, starting_energy = 270
  where region_id = 'west-java' and level = 1;
update public.mission_catalog set starting_credits = 2500, starting_energy = 300
  where region_id = 'west-java' and level = 2;

create table if not exists public.mission_attempts (
  -- Chosen by the client so that a retried request is not counted twice.
  id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  region_id text not null,
  level integer not null,
  difficulty text not null check (difficulty in ('easy', 'normal', 'hard')),
  outcome text not null check (outcome in ('completed', 'failed', 'abandoned')),
  actions text[] not null,
  final_state jsonb not null,
  -- Reported by the client, so indicative only.
  duration_seconds integer not null check (duration_seconds between 0 and 86400),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists mission_attempts_user_created_idx
  on public.mission_attempts (user_id, created_at desc);

alter table public.mission_attempts enable row level security;
revoke all on public.mission_attempts from anon, authenticated;
grant select on public.mission_attempts to authenticated;

drop policy if exists "Users read own attempts" on public.mission_attempts;
create policy "Users read own attempts" on public.mission_attempts
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Teachers read student attempts" on public.mission_attempts;
create policy "Teachers read student attempts" on public.mission_attempts
  for select to authenticated using (public.teaches_student(user_id));

create or replace function public.replay_mission(
  p_region_id text,
  p_level integer,
  p_difficulty text,
  p_actions text[]
)
returns jsonb
language plpgsql stable set search_path = public
as $$
declare
  v_mission public.mission_catalog%rowtype;
  v_action text;
  v_cost_credits integer;
  v_cost_energy integer;
  pollution integer := 78;
  biodiversity integer := 22;
  water integer := 31;
  fish integer := 18;
  trees integer := 23;
  drones integer := 3;
  credits integer;
  energy integer;
begin
  select * into v_mission from public.mission_catalog
  where region_id = p_region_id and level = p_level;
  if not found then
    raise exception 'Unknown mission: % level %', p_region_id, p_level using errcode = '22023';
  end if;

  credits := v_mission.starting_credits;
  energy := v_mission.starting_energy;

  if p_difficulty = 'easy' then
    pollution := pollution - 20; biodiversity := biodiversity + 12; water := water + 15;
    fish := fish + 14; trees := trees + 8; drones := drones + 1;
    credits := credits + 600; energy := energy + 60;
  elsif p_difficulty = 'hard' then
    pollution := pollution + 4; biodiversity := biodiversity - 6; water := water - 7;
    fish := fish - 5; trees := trees - 3; drones := drones - 1;
    credits := credits - 50; energy := energy - 40;
  elsif p_difficulty is distinct from 'normal' then
    raise exception 'Invalid difficulty' using errcode = '22023';
  end if;

  foreach v_action in array p_actions loop
    v_cost_credits := case v_action
      when 'clean_waste' then 150 when 'plant_tree' then 300 when 'build_filter' then 300 else 0 end;
    v_cost_energy := case v_action
      when 'scan_water' then 10 when 'deploy_drone' then 30 else 0 end;

    if v_action is null or v_action not in (
      'clean_waste', 'plant_tree', 'scan_water', 'deploy_drone',
      'build_filter', 'open_map', 'analyze_area', 'return_base'
    ) then
      raise exception 'Invalid action' using errcode = '22023';
    end if;

    if v_cost_credits > credits or v_cost_energy > energy then
      raise exception 'Mission objective not met: action % is not affordable', v_action
        using errcode = 'P0001';
    end if;
    credits := credits - v_cost_credits;
    energy := energy - v_cost_energy;

    case v_action
      when 'clean_waste' then
        if pollution > 0 then
          pollution := greatest(0, pollution - 15);
          fish := least(100, fish + 9);
        end if;
      when 'plant_tree' then
        trees := trees + 10;
        biodiversity := least(100, biodiversity + 10);
      when 'deploy_drone' then
        drones := drones + 1;
      when 'build_filter' then
        water := least(100, water + 16);
        fish := least(100, fish + 12);
      else
        null;
    end case;
  end loop;

  return jsonb_build_object(
    'pollution', pollution, 'biodiversity', biodiversity, 'waterQuality', water,
    'fishPopulation', fish, 'trees', trees, 'drones', drones,
    'credits', credits, 'energy', energy
  );
end;
$$;

revoke all on function public.replay_mission(text, integer, text, text[])
  from public, anon, authenticated;

create or replace function public.submit_attempt(
  p_attempt_id uuid,
  p_region_id text,
  p_level integer,
  p_difficulty text,
  p_actions text[],
  p_duration_seconds integer,
  p_reason text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mission public.mission_catalog%rowtype;
  v_state jsonb;
  v_met boolean;
  v_outcome text;
  v_progress public.user_progress;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if p_attempt_id is null
     or p_reason is null or p_reason not in ('completed', 'failed', 'abandoned')
     or coalesce(cardinality(p_actions), 0) not between 1 and 1000 then
    raise exception 'Invalid attempt' using errcode = '22023';
  end if;

  v_state := public.replay_mission(p_region_id, p_level, p_difficulty, p_actions);

  select * into v_mission from public.mission_catalog
  where region_id = p_region_id and level = p_level;

  v_met :=
    (v_mission.pollution_max is null or (v_state->>'pollution')::int <= v_mission.pollution_max)
    and (v_mission.biodiversity_min is null or (v_state->>'biodiversity')::int >= v_mission.biodiversity_min)
    and (v_mission.water_quality_min is null or (v_state->>'waterQuality')::int >= v_mission.water_quality_min)
    and (v_mission.fish_population_min is null or (v_state->>'fishPopulation')::int >= v_mission.fish_population_min)
    and (v_mission.trees_min is null or (v_state->>'trees')::int >= v_mission.trees_min)
    and (v_mission.drones_min is null or (v_state->>'drones')::int >= v_mission.drones_min);

  if v_met then
    -- Keeps the level order, reward and cooldown rules in one place.
    v_progress := public.complete_mission(
      p_region_id, p_level,
      (v_state->>'pollution')::int, (v_state->>'biodiversity')::int,
      (v_state->>'waterQuality')::int, (v_state->>'fishPopulation')::int,
      (v_state->>'trees')::int, (v_state->>'drones')::int
    );
    v_outcome := 'completed';
  else
    if (select count(*) from public.mission_attempts
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 120 then
      raise exception 'Attempt rate limit exceeded' using errcode = 'P0001';
    end if;
    v_outcome := case when p_reason = 'failed' then 'failed' else 'abandoned' end;
  end if;

  insert into public.mission_attempts (
    id, user_id, region_id, level, difficulty, outcome, actions, final_state, duration_seconds
  ) values (
    p_attempt_id, v_uid, p_region_id, p_level, p_difficulty, v_outcome, p_actions, v_state,
    greatest(0, least(coalesce(p_duration_seconds, 0), 86400))
  )
  on conflict (user_id, id) do nothing;

  return jsonb_build_object(
    'outcome', v_outcome,
    'progress', case when v_met then to_jsonb(v_progress) end
  );
end;
$$;

revoke all on function public.submit_attempt(uuid, text, integer, text, text[], integer, text)
  from public, anon;
grant execute on function public.submit_attempt(uuid, text, integer, text, text[], integer, text)
  to authenticated;

-- Completion now goes through submit_attempt only.
revoke all on function public.complete_mission(
  text, integer, integer, integer, integer, integer, integer, integer
) from public, anon, authenticated;

-- VRASS: quiz and reflection per mission
-- Apply after 20261225000000_mission_attempts.sql. Additive and safe to re-run.
--
-- The questions live in src/data/lessons.ts. The answer key is repeated here so
-- the server scores signed-in players itself. src/test/lessons.test.ts fails if
-- the two differ. The key is also in the app bundle (guests are scored there),
-- so a score shows what was answered, not that it was answered unaided.

create table if not exists public.lesson_catalog (
  region_id text not null,
  level integer not null,
  -- Zero-based index of the correct option for each question.
  answer_key integer[] not null,
  primary key (region_id, level)
);

insert into public.lesson_catalog (region_id, level, answer_key) values
  ('west-java', 1, '{1,2,0}'),
  ('west-java', 2, '{2,0,1}')
on conflict (region_id, level) do update set answer_key = excluded.answer_key;

-- Every submission is kept: the first one shows what the student knew before
-- seeing the explanations.
create table if not exists public.quiz_attempts (
  id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  region_id text not null,
  level integer not null,
  answers integer[] not null,
  score integer not null check (score >= 0),
  total integer not null check (total > 0),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists quiz_attempts_user_created_idx
  on public.quiz_attempts (user_id, created_at desc);

-- One reflection per student and mission; writing again replaces it.
create table if not exists public.reflections (
  user_id uuid not null references public.profiles(id) on delete cascade,
  region_id text not null,
  level integer not null,
  body text not null check (char_length(body) between 1 and 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, region_id, level)
);

alter table public.lesson_catalog enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.reflections enable row level security;

revoke all on public.lesson_catalog, public.quiz_attempts, public.reflections
  from anon, authenticated;
grant select on public.quiz_attempts, public.reflections to authenticated;

drop policy if exists "Users read own quiz attempts" on public.quiz_attempts;
create policy "Users read own quiz attempts" on public.quiz_attempts
  for select using (auth.uid() = user_id);
drop policy if exists "Teachers read student quiz attempts" on public.quiz_attempts;
create policy "Teachers read student quiz attempts" on public.quiz_attempts
  for select using (public.teaches_student(user_id));

drop policy if exists "Users read own reflections" on public.reflections;
create policy "Users read own reflections" on public.reflections
  for select using (auth.uid() = user_id);
drop policy if exists "Teachers read student reflections" on public.reflections;
create policy "Teachers read student reflections" on public.reflections
  for select using (public.teaches_student(user_id));

create or replace function public.submit_quiz(
  p_attempt_id uuid,
  p_region_id text,
  p_level integer,
  p_answers integer[]
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_key integer[];
  v_score integer;
  v_stored public.quiz_attempts;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select answer_key into v_key from public.lesson_catalog
  where region_id = p_region_id and level = p_level;

  if p_attempt_id is null or v_key is null
     or coalesce(cardinality(p_answers), 0) <> cardinality(v_key)
     or array_position(p_answers, null) is not null
     or not (p_answers <@ array[0, 1, 2]) then
    raise exception 'Invalid quiz submission' using errcode = '22023';
  end if;

  -- A retried request returns the first result.
  select * into v_stored from public.quiz_attempts
  where user_id = v_uid and id = p_attempt_id;

  if not found then
    if (select count(*) from public.quiz_attempts
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
      raise exception 'Quiz rate limit exceeded' using errcode = 'P0001';
    end if;

    select count(*) into v_score
    from unnest(p_answers, v_key) as t(answer, correct)
    where answer = correct;

    insert into public.quiz_attempts (id, user_id, region_id, level, answers, score, total)
    values (p_attempt_id, v_uid, p_region_id, p_level, p_answers, v_score, cardinality(v_key))
    returning * into v_stored;
  end if;

  return jsonb_build_object('score', v_stored.score, 'total', v_stored.total);
end;
$$;

create or replace function public.save_reflection(
  p_region_id text,
  p_level integer,
  p_body text
)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''), E' \t\r\n');
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if char_length(v_body) not between 1 and 1000
     or not exists (select 1 from public.lesson_catalog
                    where region_id = p_region_id and level = p_level) then
    raise exception 'Invalid reflection' using errcode = '22023';
  end if;

  insert into public.reflections (user_id, region_id, level, body)
  values (v_uid, p_region_id, p_level, v_body)
  on conflict (user_id, region_id, level)
  do update set body = excluded.body, updated_at = now();
end;
$$;

revoke all on function public.submit_quiz(uuid, text, integer, integer[]) from public, anon;
grant execute on function public.submit_quiz(uuid, text, integer, integer[]) to authenticated;
revoke all on function public.save_reflection(text, integer, text) from public, anon;
grant execute on function public.save_reflection(text, integer, text) to authenticated;

-- VRASS: achievements are granted by the server
-- Apply after 20261226000000_quiz_reflection.sql, once the matching app version
-- is deployed. Safe to re-run.
--
-- Until now a signed-in user could insert any achievement for themselves. Rows
-- that already exist are kept: they cannot be told apart from earned ones,
-- because mission results are overwritten on replay.

drop policy if exists "Users can insert own achievements" on public.user_achievements;
revoke insert, update, delete on public.user_achievements from anon, authenticated;

-- Grants every achievement the caller has earned and returns the new ids.
create or replace function public.claim_achievements()
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_missions integer;
  v_points integer;
  v_trees integer;
  v_pollution integer;
  v_new jsonb;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select coalesce(sum(cardinality(completed_levels)), 0), coalesce(sum(research_points), 0)
  into v_missions, v_points
  from public.user_progress where user_id = v_uid;

  -- Best values over completed missions, including earlier plays of a level.
  select max(trees), min(pollution) into v_trees, v_pollution
  from (
    select trees_planted as trees, pollution_final as pollution
    from public.mission_results where user_id = v_uid
    union all
    select (final_state->>'trees')::integer, (final_state->>'pollution')::integer
    from public.mission_attempts where user_id = v_uid and outcome = 'completed'
  ) as completed;

  with granted as (
    insert into public.user_achievements (user_id, achievement_id)
    select v_uid, a.id from public.achievements a
    where case a.condition_type
      when 'missions_completed' then v_missions >= a.condition_value
      when 'research_points' then v_points >= a.condition_value
      when 'trees_planted' then v_trees >= a.condition_value
      when 'pollution_below' then v_pollution <= a.condition_value
      else false
    end
    on conflict (user_id, achievement_id) do nothing
    returning achievement_id
  )
  select coalesce(jsonb_agg(achievement_id), '[]'::jsonb) into v_new from granted;

  return v_new;
end;
$$;

revoke all on function public.claim_achievements() from public, anon;
grant execute on function public.claim_achievements() to authenticated;

-- VRASS: student accounts issued by a teacher (class code, number and PIN)
-- Apply after 20261227000000_server_achievements.sql. Safe to re-run.
--
-- These accounts have no real email address. The server (service role) creates
-- them and signs them in after verify_student_pin succeeds. PINs are stored as
-- salted hashes and shown once to the teacher.

create table if not exists public.student_accounts (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  -- Register number used to sign in, unique within the class.
  number integer not null check (number > 0),
  -- The teacher's own label. Only that teacher can read it.
  alias text not null check (char_length(alias) between 1 and 40),
  pin_salt text not null,
  pin_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  unique (class_id, number)
);

alter table public.student_accounts enable row level security;
revoke all on public.student_accounts from anon, authenticated;
-- The salt and hash are never readable by clients.
grant select (student_id, class_id, number, alias, locked_until)
  on public.student_accounts to authenticated;

drop policy if exists "Teachers read their student accounts" on public.student_accounts;
create policy "Teachers read their student accounts" on public.student_accounts
  for select using (public.teaches_class(class_id));

-- A new six-digit PIN from the cryptographic random source of gen_random_uuid().
create or replace function public.set_student_pin(p_student_id uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_pin text;
  v_salt text := replace(gen_random_uuid()::text, '-', '');
begin
  v_pin := lpad(
    ((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint)
      % 1000000)::text, 6, '0');

  update public.student_accounts
  set pin_salt = v_salt,
      pin_hash = encode(sha256(convert_to(v_salt || v_pin, 'UTF8')), 'hex'),
      failed_attempts = 0,
      locked_until = null
  where student_id = p_student_id;

  return v_pin;
end;
$$;
revoke all on function public.set_student_pin(uuid) from public, anon, authenticated;

-- Server only: it trusts p_teacher_id and takes over the given account.
create or replace function public.register_student(
  p_teacher_id uuid,
  p_class_id uuid,
  p_student_id uuid,
  p_alias text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_number integer;
  v_pin text;
begin
  -- Locking the class keeps numbers unique when two requests run at once.
  perform 1 from public.classes c
  join public.profiles p on p.id = c.teacher_id and p.role = 'teacher'
  where c.id = p_class_id and c.teacher_id = p_teacher_id
  for update of c;
  if not found then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  if (select count(*) from public.student_accounts where class_id = p_class_id) >= 50 then
    raise exception 'A class holds at most 50 student accounts' using errcode = 'P0001';
  end if;

  select coalesce(max(number), 0) + 1 into v_number
  from public.student_accounts where class_id = p_class_id;

  insert into public.student_accounts (student_id, class_id, number, alias, pin_salt, pin_hash)
  values (p_student_id, p_class_id, v_number, btrim(p_alias), '', '');
  insert into public.class_members (class_id, student_id)
  values (p_class_id, p_student_id);
  v_pin := public.set_student_pin(p_student_id);

  return jsonb_build_object('number', v_number, 'pin', v_pin);
end;
$$;
revoke all on function public.register_student(uuid, uuid, uuid, text)
  from public, anon, authenticated;
grant execute on function public.register_student(uuid, uuid, uuid, text) to service_role;

-- Server only. Returns a status instead of raising, so that a wrong PIN is
-- counted even though the sign-in fails.
create or replace function public.verify_student_pin(
  p_code text,
  p_number integer,
  p_pin text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_account public.student_accounts%rowtype;
begin
  select s.* into v_account
  from public.student_accounts s
  join public.class_codes c on c.class_id = s.class_id
  where c.code = upper(btrim(p_code)) and s.number = p_number
  for update of s;

  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;
  if v_account.locked_until > now() then
    return jsonb_build_object('status', 'locked');
  end if;

  if v_account.pin_hash
     is distinct from encode(sha256(convert_to(v_account.pin_salt || p_pin, 'UTF8')), 'hex') then
    -- Five wrong PINs lock the account for 15 minutes.
    update public.student_accounts
    set failed_attempts = case when failed_attempts >= 4 then 0 else failed_attempts + 1 end,
        locked_until = case when failed_attempts >= 4 then now() + interval '15 minutes' end
    where student_id = v_account.student_id;
    return jsonb_build_object('status', 'invalid');
  end if;

  update public.student_accounts set failed_attempts = 0, locked_until = null
  where student_id = v_account.student_id;
  return jsonb_build_object('status', 'ok', 'student_id', v_account.student_id);
end;
$$;
revoke all on function public.verify_student_pin(text, integer, text)
  from public, anon, authenticated;
grant execute on function public.verify_student_pin(text, integer, text) to service_role;

create or replace function public.teaches_account(p_student_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.student_accounts
    where student_id = p_student_id and public.teaches_class(class_id)
  );
$$;
revoke all on function public.teaches_account(uuid) from public, anon;
grant execute on function public.teaches_account(uuid) to authenticated;

create or replace function public.reset_student_pin(p_student_id uuid)
returns text
language plpgsql security definer set search_path = public
as $$
begin
  if not public.teaches_account(p_student_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  return public.set_student_pin(p_student_id);
end;
$$;
revoke all on function public.reset_student_pin(uuid) from public, anon;
grant execute on function public.reset_student_pin(uuid) to authenticated;

-- Deletes an account the teacher issued, with everything recorded for it.
create or replace function public.delete_student(p_student_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.teaches_account(p_student_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  delete from auth.users where id = p_student_id;
end;
$$;
revoke all on function public.delete_student(uuid) from public, anon;
grant execute on function public.delete_student(uuid) to authenticated;

-- A teacher who issued accounts must delete them first; otherwise children's
-- accounts would be left behind with no one able to manage them.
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
  if exists (
    select 1 from public.student_accounts s
    join public.classes c on c.id = s.class_id
    where c.teacher_id = v_uid
  ) then
    raise exception 'Delete your students first' using errcode = 'P0001';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

-- An issued account belongs to one class: it cannot join another, and only
-- delete_student removes it.
create or replace function public.join_class(p_code text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_role text;
  v_class_id uuid;
begin
  select role into v_role from public.profiles where id = auth.uid();
  if v_role is distinct from 'student'
     or exists (select 1 from public.student_accounts where student_id = auth.uid()) then
    raise exception 'Only a student can join a class' using errcode = '42501';
  end if;

  select class_id into v_class_id
  from public.class_codes
  where code = upper(btrim(p_code));

  if v_class_id is null then
    raise exception 'Unknown class code' using errcode = '22023';
  end if;

  insert into public.class_members (class_id, student_id)
  values (v_class_id, auth.uid())
  on conflict do nothing;

  return v_class_id;
end;
$$;

create or replace function public.remove_class_member(p_class_id uuid, p_student_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null
     or (p_student_id is distinct from auth.uid() and not public.teaches_class(p_class_id))
     or exists (select 1 from public.student_accounts
                where student_id = p_student_id and class_id = p_class_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  delete from public.class_members
  where class_id = p_class_id and student_id = p_student_id;
end;
$$;

-- VRASS: per-student results for a class
-- Apply after 20261228000000_student_accounts.sql. Safe to re-run.
--
-- Summarised in the database, so a class with a long attempt history is not
-- cut off by the API row limit. It runs with the caller's own rights: row
-- level security decides which rows are counted.

create or replace function public.class_results(p_class_id uuid)
returns jsonb
language plpgsql stable security invoker set search_path = public
as $$
begin
  if not public.teaches_class(p_class_id) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  return (
    with members as (
      select student_id from public.class_members where class_id = p_class_id
    ),
    completed as (
      select p.user_id, p.region_id, l.level
      from public.user_progress p
      join members m on m.student_id = p.user_id
      cross join lateral unnest(p.completed_levels) as l(level)
    ),
    plays as (
      select a.user_id, a.region_id, a.level,
             count(*) as attempts, max(a.created_at) as last_at
      from public.mission_attempts a
      join members m on m.student_id = a.user_id
      group by a.user_id, a.region_id, a.level
    ),
    quizzes as (
      select q.user_id, q.region_id, q.level,
             (array_agg(q.score order by q.created_at, q.id))[1] as first_score,
             max(q.score) as best_score,
             max(q.total) as total,
             count(*) as tries,
             max(q.created_at) as last_at
      from public.quiz_attempts q
      join members m on m.student_id = q.user_id
      group by q.user_id, q.region_id, q.level
    ),
    notes as (
      select r.user_id, r.region_id, r.level, r.body, r.updated_at as last_at
      from public.reflections r
      join members m on m.student_id = r.user_id
    ),
    keys as (
      select user_id, region_id, level from completed
      union select user_id, region_id, level from plays
      union select user_id, region_id, level from quizzes
      union select user_id, region_id, level from notes
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'studentId', k.user_id,
      'regionId', k.region_id,
      'level', k.level,
      'completed', c.user_id is not null,
      'attempts', coalesce(p.attempts, 0),
      'firstScore', q.first_score,
      'bestScore', q.best_score,
      'total', q.total,
      'quizTries', coalesce(q.tries, 0),
      'reflection', n.body,
      'lastActivity', greatest(p.last_at, q.last_at, n.last_at)
    )), '[]'::jsonb)
    from keys k
    left join completed c using (user_id, region_id, level)
    left join plays p using (user_id, region_id, level)
    left join quizzes q using (user_id, region_id, level)
    left join notes n using (user_id, region_id, level)
  );
end;
$$;

revoke all on function public.class_results(uuid) from public, anon;
grant execute on function public.class_results(uuid) to authenticated;

-- VRASS: server verification of the level 1 game with rounds and rain
-- Apply after 20261230000000_bigger_action_steps.sql. Additive and safe to
-- re-run: the functions the current game uses keep behaving as before, so this
-- may be applied before the app release.
--
-- The rules mirror src/lib/gameplay/stage-b.ts.
-- src/test/stage-b-server.test.ts fails if the two drift apart.

-- Order, reward and cooldown rules of a completion, without judging the metrics.
-- Only the functions below may call it.
create or replace function public.record_mission_completion(
  p_region_id text,
  p_level integer,
  p_pollution integer,
  p_biodiversity integer,
  p_water_quality integer,
  p_fish_population integer,
  p_trees integer,
  p_drones integer
)
returns public.user_progress
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mission public.mission_catalog%rowtype;
  v_existing public.user_progress;
  v_progress public.user_progress;
  v_completed integer[];
  v_award integer;
  v_already_completed boolean;
  v_last_completed timestamptz;
  v_wait_seconds integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  select * into v_mission from public.mission_catalog
  where region_id = p_region_id and level = p_level;
  if not found then
    raise exception 'Unknown mission: % level %', p_region_id, p_level using errcode = '22023';
  end if;

  select *
  into v_existing
  from public.user_progress
  where user_id = v_uid and region_id = p_region_id
  for update;

  v_completed := coalesce(v_existing.completed_levels, '{}'::integer[]);

  if p_level > 1 and not ((p_level - 1) = any(v_completed)) then
    raise exception 'Level % must be completed first', p_level - 1 using errcode = 'P0001';
  end if;

  v_already_completed := p_level = any(v_completed);

  if v_already_completed then
    -- Replays are idempotent and never award points again.
    v_award := 0;
  else
    -- Limit the completion rate across all missions. This catches clients that
    -- submit fabricated progress for several levels in quick succession.
    select max(completed_at)
    into v_last_completed
    from public.mission_results
    where user_id = v_uid;

    if v_last_completed is not null
       and v_last_completed > now() - make_interval(secs => v_mission.min_completion_seconds) then
      v_wait_seconds := greatest(
        1,
        ceil(extract(epoch from (
          v_last_completed
          + make_interval(secs => v_mission.min_completion_seconds)
          - now()
        )))::integer
      );
      raise exception 'Mission completion rate limit exceeded; wait % seconds', v_wait_seconds using errcode = 'P0001';
    end if;

    v_award := v_mission.research_points;
    v_completed := array_append(v_completed, p_level);
  end if;

  select coalesce(array_agg(distinct lvl order by lvl), '{}'::integer[])
  into v_completed
  from unnest(v_completed) as t(lvl)
  where lvl is not null;

  insert into public.mission_results (
    user_id, region_id, level, pollution_final, biodiversity_final,
    water_quality_final, fish_population_final, trees_planted,
    drones_deployed, research_points_earned
  ) values (
    v_uid, p_region_id, p_level, p_pollution, p_biodiversity,
    p_water_quality, p_fish_population, p_trees,
    p_drones, v_award
  )
  on conflict (user_id, region_id, level) do update set
    pollution_final = excluded.pollution_final,
    biodiversity_final = excluded.biodiversity_final,
    water_quality_final = excluded.water_quality_final,
    fish_population_final = excluded.fish_population_final,
    trees_planted = excluded.trees_planted,
    drones_deployed = excluded.drones_deployed,
    research_points_earned = greatest(
      coalesce(mission_results.research_points_earned, 0),
      excluded.research_points_earned
    );

  insert into public.user_progress (
    user_id, region_id, current_level, completed_levels,
    research_points, unlocked_items, updated_at
  ) values (
    v_uid, p_region_id, greatest(p_level + 1, 1), v_completed,
    v_award, '{}', now()
  )
  on conflict (user_id, region_id) do update set
    current_level = greatest(user_progress.current_level, excluded.current_level),
    completed_levels = v_completed,
    research_points = coalesce(user_progress.research_points, 0) + v_award,
    updated_at = now()
  returning * into v_progress;

  return v_progress;
end;
$$;

revoke all on function public.record_mission_completion(
  text, integer, integer, integer, integer, integer, integer, integer
) from public, anon, authenticated;

create or replace function public.complete_mission(
  p_region_id text,
  p_level integer,
  p_pollution integer,
  p_biodiversity integer,
  p_water_quality integer,
  p_fish_population integer,
  p_trees integer,
  p_drones integer
)
returns public.user_progress
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mission public.mission_catalog%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_level < 1 then
    raise exception 'Invalid mission level: %', p_level using errcode = '22023';
  end if;

  select *
  into v_mission
  from public.mission_catalog
  where region_id = p_region_id and level = p_level;

  if not found then
    raise exception 'Unknown mission: % level %', p_region_id, p_level using errcode = '22023';
  end if;

  if p_pollution is null or p_pollution < 0 or p_pollution > 100
     or p_biodiversity is null or p_biodiversity < 0 or p_biodiversity > 100
     or p_water_quality is null or p_water_quality < 0 or p_water_quality > 100
     or p_fish_population is null or p_fish_population < 0 or p_fish_population > 100
     or p_trees is null or p_trees < 0 or p_trees > 100000
     or p_drones is null or p_drones < 0 or p_drones > 100000 then
    raise exception 'Invalid mission stats' using errcode = '22023';
  end if;

  if v_mission.pollution_max is not null and p_pollution > v_mission.pollution_max then
    raise exception 'Mission objective not met: pollution % exceeds %', p_pollution, v_mission.pollution_max using errcode = 'P0001';
  end if;
  if v_mission.biodiversity_min is not null and p_biodiversity < v_mission.biodiversity_min then
    raise exception 'Mission objective not met: biodiversity % is below %', p_biodiversity, v_mission.biodiversity_min using errcode = 'P0001';
  end if;
  if v_mission.water_quality_min is not null and p_water_quality < v_mission.water_quality_min then
    raise exception 'Mission objective not met: water quality % is below %', p_water_quality, v_mission.water_quality_min using errcode = 'P0001';
  end if;
  if v_mission.fish_population_min is not null and p_fish_population < v_mission.fish_population_min then
    raise exception 'Mission objective not met: fish population % is below %', p_fish_population, v_mission.fish_population_min using errcode = 'P0001';
  end if;
  if v_mission.trees_min is not null and p_trees < v_mission.trees_min then
    raise exception 'Mission objective not met: trees % is below %', p_trees, v_mission.trees_min using errcode = 'P0001';
  end if;
  if v_mission.drones_min is not null and p_drones < v_mission.drones_min then
    raise exception 'Mission objective not met: drones % is below %', p_drones, v_mission.drones_min using errcode = 'P0001';
  end if;

  return public.record_mission_completion(
    p_region_id, p_level, p_pollution, p_biodiversity,
    p_water_quality, p_fish_population, p_trees, p_drones
  );
end;
$$;

-- Replays the plan. 'rain' ends a round; there are two rounds.
create or replace function public.replay_stage_b(p_difficulty text, p_actions text[])
returns jsonb
language plpgsql immutable set search_path = public
as $$
declare
  v_action text;
  v_cost integer;
  v_rounds integer := 0;
  coins integer;
  waste boolean := true;
  sewage boolean := true;
  erosion boolean := true;
  educated boolean := false;
  planted boolean := false;
  rooted boolean := false;
  aerated boolean := false;
begin
  coins := case p_difficulty when 'easy' then 6 when 'normal' then 5 when 'hard' then 4 end;
  if coins is null then
    raise exception 'Invalid difficulty' using errcode = '22023';
  end if;

  foreach v_action in array p_actions loop
    if v_action is null
       or v_action not in ('angkut', 'edukasi', 'ipal', 'tanam', 'aerator', 'rain')
       or v_rounds >= 2 then
      raise exception 'Invalid action' using errcode = '22023';
    end if;

    if v_action = 'rain' then
      waste := waste or not educated;
      erosion := not rooted;
      rooted := planted;
      aerated := false;
      v_rounds := v_rounds + 1;
      if v_rounds = 1 then
        coins := coins + case p_difficulty when 'easy' then 6 else 5 end;
      end if;
      continue;
    end if;

    v_cost := case when v_action = 'ipal' then 3 else 2 end;
    if v_cost > coins
       or (v_action = 'angkut' and not waste)
       or (v_action = 'edukasi' and educated)
       or (v_action = 'ipal' and not sewage)
       or (v_action = 'tanam' and planted)
       or (v_action = 'aerator' and aerated) then
      raise exception 'Invalid action' using errcode = '22023';
    end if;
    coins := coins - v_cost;

    case v_action
      when 'angkut' then waste := false;
      when 'edukasi' then educated := true;
      when 'ipal' then sewage := false;
      when 'tanam' then planted := true;
      else aerated := true;
    end case;
  end loop;

  return jsonb_build_object(
    'waterQuality', 100 - (5 + case when waste then 35 else 0 end
                             + case when sewage then 30 else 0 end
                             + case when erosion then 20 else 0 end),
    'rounds', v_rounds, 'coins', coins,
    'waste', waste, 'sewage', sewage, 'erosion', erosion
  );
end;
$$;

revoke all on function public.replay_stage_b(text, text[]) from public, anon, authenticated;

-- A verified win completes west-java level 1.
create or replace function public.submit_stage_b(
  p_attempt_id uuid,
  p_difficulty text,
  p_actions text[],
  p_duration_seconds integer,
  p_reason text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_state jsonb;
  v_water integer;
  v_met boolean;
  v_outcome text;
  v_progress public.user_progress;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if p_attempt_id is null
     or p_reason is null or p_reason not in ('completed', 'failed', 'abandoned')
     or coalesce(cardinality(p_actions), 0) not between 1 and 12 then
    raise exception 'Invalid attempt' using errcode = '22023';
  end if;

  v_state := public.replay_stage_b(p_difficulty, p_actions);
  v_water := (v_state->>'waterQuality')::int;
  v_met := (v_state->>'rounds')::int = 2 and v_water >= 80;

  if v_met then
    v_progress := public.record_mission_completion(
      'west-java', 1, 100 - v_water, null, v_water, null, null, null
    );
    v_outcome := 'completed';
  else
    if (select count(*) from public.mission_attempts
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 120 then
      raise exception 'Attempt rate limit exceeded' using errcode = 'P0001';
    end if;
    v_outcome := case when p_reason = 'failed' then 'failed' else 'abandoned' end;
  end if;

  insert into public.mission_attempts (
    id, user_id, region_id, level, difficulty, outcome, actions, final_state, duration_seconds
  ) values (
    p_attempt_id, v_uid, 'west-java', 1, p_difficulty, v_outcome, p_actions, v_state,
    greatest(0, least(coalesce(p_duration_seconds, 0), 86400))
  )
  on conflict (user_id, id) do nothing;

  return jsonb_build_object(
    'outcome', v_outcome,
    'progress', case when v_met then to_jsonb(v_progress) end
  );
end;
$$;

revoke all on function public.submit_stage_b(uuid, text, text[], integer, text)
  from public, anon;
grant execute on function public.submit_stage_b(uuid, text, text[], integer, text)
  to authenticated;

-- VRASS: server verification of level 2 in seasons, and trees for achievements
-- Apply after 20261231000000_stage_b_level_one.sql. Additive and safe to re-run:
-- it may be applied before the app release.
--
-- The level 2 rules mirror src/lib/gameplay/stage-l2.ts.
-- src/test/stage-l2-server.test.ts fails if the two drift apart.

-- A level 1 win now records its riverbank trees, so tree achievements count it.
create or replace function public.submit_stage_b(
  p_attempt_id uuid,
  p_difficulty text,
  p_actions text[],
  p_duration_seconds integer,
  p_reason text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_state jsonb;
  v_water integer;
  v_met boolean;
  v_outcome text;
  v_progress public.user_progress;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if p_attempt_id is null
     or p_reason is null or p_reason not in ('completed', 'failed', 'abandoned')
     or coalesce(cardinality(p_actions), 0) not between 1 and 12 then
    raise exception 'Invalid attempt' using errcode = '22023';
  end if;

  v_state := public.replay_stage_b(p_difficulty, p_actions);
  v_water := (v_state->>'waterQuality')::int;
  v_met := (v_state->>'rounds')::int = 2 and v_water >= 80;

  if v_met then
    v_progress := public.record_mission_completion(
      'west-java', 1, 100 - v_water, null, v_water, null, 50, null
    );
    v_outcome := 'completed';
  else
    if (select count(*) from public.mission_attempts
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 120 then
      raise exception 'Attempt rate limit exceeded' using errcode = 'P0001';
    end if;
    v_outcome := case when p_reason = 'failed' then 'failed' else 'abandoned' end;
  end if;

  insert into public.mission_attempts (
    id, user_id, region_id, level, difficulty, outcome, actions, final_state, duration_seconds
  ) values (
    p_attempt_id, v_uid, 'west-java', 1, p_difficulty, v_outcome, p_actions, v_state,
    greatest(0, least(coalesce(p_duration_seconds, 0), 86400))
  )
  on conflict (user_id, id) do nothing;

  return jsonb_build_object(
    'outcome', v_outcome,
    'progress', case when v_met then to_jsonb(v_progress) end
  );
end;
$$;

-- Wins saved before this had no tree count. Only the rounds game left it empty.
update public.mission_results set trees_planted = 50
where region_id = 'west-java' and level = 1 and trees_planted is null;

-- Replays the plan. 'musim' ends a season; there are two seasons. p_logged is
-- the block being logged, 1 to 3.
create or replace function public.replay_stage_l2(
  p_difficulty text,
  p_logged integer,
  p_actions text[]
)
returns jsonb
language plpgsql immutable set search_path = public
as $$
declare
  v_action text;
  v_cost integer;
  v_seasons integer := 0;
  v_patrol integer;
  v_livelihood_before boolean := false;
  coins integer;
  mapped boolean := false;
  livelihood boolean := false;
  forest text := 'bare';
  age integer := 0;
begin
  coins := case p_difficulty when 'easy' then 9 when 'normal' then 8 when 'hard' then 6 end;
  if coins is null then
    raise exception 'Invalid difficulty' using errcode = '22023';
  end if;

  foreach v_action in array p_actions loop
    if v_action is null
       or v_action not in (
         'drone', 'patroli1', 'patroli2', 'patroli3', 'usaha', 'asli', 'cepat', 'musim')
       or v_seasons >= 2 then
      raise exception 'Invalid action' using errcode = '22023';
    end if;

    if v_action = 'musim' then
      if v_patrol is not distinct from p_logged or v_livelihood_before then
        if forest <> 'bare' then
          age := age + 1;
        end if;
      else
        forest := 'bare';
        age := 0;
      end if;
      v_livelihood_before := livelihood;
      v_patrol := null;
      v_seasons := v_seasons + 1;
      if v_seasons = 1 then
        coins := coins + case p_difficulty when 'hard' then 5 else 6 end;
      end if;
      continue;
    end if;

    v_cost := case when v_action = 'drone' then 1 when v_action in ('usaha', 'asli') then 3 else 2 end;
    if v_cost > coins
       or (v_action = 'drone' and mapped)
       or (v_action = 'usaha' and livelihood)
       or (v_action in ('asli', 'cepat') and forest <> 'bare')
       or (v_action like 'patroli%' and v_patrol is not null) then
      raise exception 'Invalid action' using errcode = '22023';
    end if;
    coins := coins - v_cost;

    case
      when v_action = 'drone' then mapped := true;
      when v_action = 'usaha' then livelihood := true;
      when v_action in ('asli', 'cepat') then
        forest := v_action;
        age := 0;
      else v_patrol := right(v_action, 1)::integer;
    end case;
  end loop;

  return jsonb_build_object(
    'habitat', 95 - case when livelihood then 0 else 35 end
                  - case when forest = 'asli' and age >= 2 then 0
                         when forest = 'asli' then 25
                         when forest = 'cepat' then 20
                         else 30 end,
    'seasons', v_seasons, 'coins', coins,
    'forest', forest, 'age', age, 'livelihood', livelihood
  );
end;
$$;

revoke all on function public.replay_stage_l2(text, integer, text[]) from public, anon, authenticated;

-- A verified win completes west-java level 2.
create or replace function public.submit_stage_l2(
  p_attempt_id uuid,
  p_difficulty text,
  p_actions text[],
  p_duration_seconds integer,
  p_reason text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_state jsonb;
  v_habitat integer;
  v_met boolean;
  v_outcome text;
  v_progress public.user_progress;
begin
  if v_uid is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;
  if p_attempt_id is null
     or p_reason is null or p_reason not in ('completed', 'failed', 'abandoned')
     or coalesce(cardinality(p_actions), 0) not between 1 and 12 then
    raise exception 'Invalid attempt' using errcode = '22023';
  end if;

  -- The logged block comes from the attempt id, the same way the app picks it.
  v_state := public.replay_stage_l2(
    p_difficulty, 1 + get_byte(uuid_send(p_attempt_id), 15) % 3, p_actions
  );
  v_habitat := (v_state->>'habitat')::int;
  v_met := (v_state->>'seasons')::int = 2 and v_habitat >= 80;

  if v_met then
    v_progress := public.record_mission_completion(
      'west-java', 2, null, v_habitat, null, null, 100, null
    );
    v_outcome := 'completed';
  else
    if (select count(*) from public.mission_attempts
        where user_id = v_uid and created_at > now() - interval '1 hour') >= 120 then
      raise exception 'Attempt rate limit exceeded' using errcode = 'P0001';
    end if;
    v_outcome := case when p_reason = 'failed' then 'failed' else 'abandoned' end;
  end if;

  insert into public.mission_attempts (
    id, user_id, region_id, level, difficulty, outcome, actions, final_state, duration_seconds
  ) values (
    p_attempt_id, v_uid, 'west-java', 2, p_difficulty, v_outcome, p_actions, v_state,
    greatest(0, least(coalesce(p_duration_seconds, 0), 86400))
  )
  on conflict (user_id, id) do nothing;

  return jsonb_build_object(
    'outcome', v_outcome,
    'progress', case when v_met then to_jsonb(v_progress) end
  );
end;
$$;

revoke all on function public.submit_stage_l2(uuid, text, text[], integer, text)
  from public, anon;
grant execute on function public.submit_stage_l2(uuid, text, text[], integer, text)
  to authenticated;

-- VRASS: make "Lead Researcher" reachable
-- Apply after 20270101000000_stage_b_level_two.sql. Safe to re-run.
--
-- It asked for 1000 research points, but the two missions give 250 + 400.

update public.achievements
set condition_value = 650, description = 'Kumpulkan 650 research points'
where id = 'lead-researcher';

-- Players who already finished both missions should not have to play again.
insert into public.user_achievements (user_id, achievement_id)
select user_id, 'lead-researcher'
from public.user_progress
group by user_id
having sum(research_points) >= 650
on conflict (user_id, achievement_id) do nothing;

-- Short app feedback from testers.
--
-- Guests may send it too, and nothing says who sent it: no user id, no name.
-- Only the project owner reads it, in the Supabase dashboard.

create table if not exists public.app_feedback (
  id uuid primary key,
  role text not null check (role in ('student', 'teacher', 'resident')),
  ease integer not null check (ease between 1 and 3),
  fun integer not null check (fun between 1 and 3),
  comment text check (char_length(comment) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists app_feedback_created_idx
  on public.app_feedback (created_at desc);

alter table public.app_feedback enable row level security;
revoke all on public.app_feedback from anon, authenticated;

create or replace function public.submit_feedback(
  p_id uuid, p_role text, p_ease integer, p_fun integer, p_comment text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The sender is unknown, so the limit is for everyone together.
  if (select count(*) from public.app_feedback
      where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Feedback rate limit exceeded; try again in a minute';
  end if;

  insert into public.app_feedback (id, role, ease, fun, comment)
  values (p_id, p_role, p_ease, p_fun, nullif(btrim(p_comment), ''))
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.submit_feedback(uuid, text, integer, integer, text) from public;
grant execute on function public.submit_feedback(uuid, text, integer, integer, text)
  to anon, authenticated;

-- Security hardening (same as migrations/20270104000000_security_hardening.sql).

-- The app saves through submit_stage_b and submit_stage_l2. This older
-- function let a signed-in user finish both missions with the old, easier rules.
revoke all on function public.submit_attempt(uuid, text, integer, text, text[], integer, text)
  from public, anon, authenticated;

-- Row level security already blocks these writes. Taking the privilege away too
-- means one wrong policy later does not open a table.
revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon, authenticated;

-- A won mission could be sent again and again, filling the history without limit.
create or replace function public.limit_mission_attempts()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.mission_attempts
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 150 then
    raise exception 'Attempt rate limit exceeded' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_mission_attempts() from public, anon, authenticated;

drop trigger if exists mission_attempts_limit on public.mission_attempts;
create trigger mission_attempts_limit
  before insert on public.mission_attempts
  for each row execute function public.limit_mission_attempts();

create or replace function public.verify_student_pin(
  p_code text,
  p_number integer,
  p_pin text
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_account public.student_accounts%rowtype;
begin
  select s.* into v_account
  from public.student_accounts s
  join public.class_codes c on c.class_id = s.class_id
  where c.code = upper(btrim(p_code)) and s.number = p_number
  for update of s;

  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;
  if v_account.locked_until > now() then
    return jsonb_build_object('status', 'locked');
  end if;

  if v_account.pin_hash
     is distinct from encode(sha256(convert_to(v_account.pin_salt || p_pin, 'UTF8')), 'hex') then
    -- Every fifth wrong PIN locks the account: 15 minutes, then 30, then an
    -- hour, up to a day. Only a right PIN or a new PIN starts the count again,
    -- so guessing slowly does not stay cheap.
    update public.student_accounts
    set failed_attempts = failed_attempts + 1,
        locked_until = case when (failed_attempts + 1) % 5 = 0 then
          now() + least(
            interval '15 minutes' * power(2, least((failed_attempts + 1) / 5 - 1, 10)),
            interval '1 day')
        end
    where student_id = v_account.student_id;
    return jsonb_build_object('status', 'invalid');
  end if;

  update public.student_accounts set failed_attempts = 0, locked_until = null
  where student_id = v_account.student_id;
  return jsonb_build_object('status', 'ok', 'student_id', v_account.student_id);
end;
$$;

create or replace function public.submit_feedback(
  p_id uuid, p_role text, p_ease integer, p_fun integer, p_comment text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The sender is unknown, so the limit is for everyone together.
  if (select count(*) from public.app_feedback
      where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Feedback rate limit exceeded; try again in a minute';
  end if;

  -- And a ceiling for a day, so a script cannot keep filling the table.
  if (select count(*) from public.app_feedback
      where created_at > now() - interval '1 day') >= 500 then
    raise exception 'Feedback rate limit exceeded; try again tomorrow';
  end if;

  insert into public.app_feedback (id, role, ease, fun, comment)
  values (p_id, p_role, p_ease, p_fun, nullif(btrim(p_comment), ''))
  on conflict (id) do nothing;
end;
$$;
