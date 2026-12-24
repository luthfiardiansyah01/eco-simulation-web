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
