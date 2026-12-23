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
