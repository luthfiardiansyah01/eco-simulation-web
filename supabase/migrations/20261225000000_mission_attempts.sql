-- VRASS: mission attempt history with server-side verification
-- Apply after 20261224000000_roles_classes.sql. Additive and safe to re-run.
--
-- The client sends the list of actions it took. The server replays them and
-- derives the final environment itself, so it no longer trusts client metrics.
-- This proves the sequence was legal and affordable, not that a person played
-- it by hand.
--
-- The rules in replay_mission() mirror src/lib/gameplay (actions.ts and
-- difficulty.ts). src/test/attempts.test.ts fails if the two drift apart.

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
      when 'clean_waste' then 50 when 'plant_tree' then 30 when 'build_filter' then 150 else 0 end;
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
          pollution := greatest(0, pollution - 5);
          fish := least(100, fish + 3);
        end if;
      when 'plant_tree' then
        trees := trees + 1;
        biodiversity := least(100, biodiversity + 2);
      when 'deploy_drone' then
        drones := drones + 1;
      when 'build_filter' then
        water := least(100, water + 8);
        fish := least(100, fish + 5);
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
