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
