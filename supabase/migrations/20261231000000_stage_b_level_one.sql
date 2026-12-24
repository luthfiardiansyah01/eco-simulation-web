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
