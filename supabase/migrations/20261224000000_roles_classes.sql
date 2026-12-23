-- VRASS: roles, schools and classes
-- Apply after 20261223000000_child_privacy.sql. Additive and safe to re-run.
--
-- Roles live in public.profiles, which clients cannot write. They are never read
-- from user_metadata, which users can edit. Teachers are appointed by an
-- administrator in the SQL editor (see supabase/README.md).
--
-- All class writes go through the functions below. Clients only get SELECT,
-- limited by row level security.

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
