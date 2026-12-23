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
