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
