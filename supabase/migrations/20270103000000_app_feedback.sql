-- VRASS: short app feedback from testers
-- Apply after 20270102000000_reachable_lead_researcher.sql. Additive and safe to re-run.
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
