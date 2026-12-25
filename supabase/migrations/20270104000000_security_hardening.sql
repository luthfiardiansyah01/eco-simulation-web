-- VRASS: security hardening after the audit
-- Apply after 20270103000000_app_feedback.sql. Safe to re-run; no data is lost.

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
