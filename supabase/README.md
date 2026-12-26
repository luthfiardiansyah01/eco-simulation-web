# Supabase setup

## Fresh project

Run `schema.sql` once in the Supabase SQL editor, or let the CLI apply the migrations
(`supabase db push` on a new remote project, `supabase db reset` locally). Both ways give the
same database; `src/test/migrations.test.ts` checks this. Use one, not both.

The file creates the tables, RLS policies, achievement and mission catalogs, the signup trigger,
the mission verification functions (`submit_stage_b`, `submit_stage_l2`, and the older
`submit_attempt`), and the `get_leaderboard` RPC (closed to clients).

## Existing project

Apply the migrations in `migrations/` in filename order:

```bash
supabase db push
```

Or paste the migration files into the SQL editor in filename order.

`20261011000000_baseline.sql` is for empty databases and does nothing on a project that
already has tables.

If the project was set up by pasting SQL, the CLI has no record of it and `db push` would
run every file again. That is safe, but to record them without running them use
`supabase migration repair --status applied <version> ...`. If the CLI already has a record
and reports files to be inserted before the last applied one (the baseline), mark it the
same way:

```bash
supabase migration repair --status applied 20261011000000
```

`20261230000000_bigger_action_steps.sql` changes the numbers the server uses to replay a
mission. Apply it at the same time as the app release that contains it: with only one of the
two, signed-in students' completed missions are not saved.

The migrations are idempotent and add:

- `achievements` and `user_achievements` tables + policies + seed rows,
- a unique `(user_id, region_id, level)` result key,
- a collision-safe `handle_new_user` trigger,
- a `mission_catalog` table containing the server-side objectives, rewards, and cooldown
  for each region/level,
- `complete_mission(...)`, which validates the final metrics against `mission_catalog`,
  derives research points on the server, merges completed levels transactionally, prevents
  replay farming, and enforces sequential level progression,
- a completion cooldown that rejects first-time completions submitted less than 30 seconds
  after the previous mission (replays remain idempotent),
- `get_leaderboard(...)`, a `security definer` ranking RPC (closed to clients by the child
  privacy migration below),
- integrity guards that revoke direct `user_progress` and `mission_results` writes, so
  progress can only be changed through `complete_mission`.

Keep `mission_catalog` in sync with `src/data/regions.ts` whenever objectives, rewards, or
mission levels change. The games played in rounds do not use its objective limits; those
serve older app versions. A level that exists in the app but not in the catalog is rejected
by the RPC instead of silently saving untrusted progress.

### Check what a project has

Run this in the SQL editor. It only reads. The answer should be `all present`.

```sql
select coalesce(string_agg(part, ', '), 'all present') as missing
from (values
  ('leaderboard', to_regprocedure('public.get_leaderboard(integer)') is not null),
  ('classes', to_regclass('public.classes') is not null),
  ('mission_attempts', to_regclass('public.mission_attempts') is not null),
  ('quiz', to_regclass('public.quiz_attempts') is not null),
  ('student accounts', to_regclass('public.student_accounts') is not null),
  ('class_results', to_regprocedure('public.class_results(uuid)') is not null),
  ('level 1', to_regprocedure('public.submit_stage_b(uuid,text,text[],integer,text)') is not null),
  ('level 2', to_regprocedure('public.submit_stage_l2(uuid,text,text[],integer,text)') is not null),
  ('feedback', to_regclass('public.app_feedback') is not null),
  ('security', exists (select 1 from pg_trigger where tgname = 'mission_attempts_limit'))
) as t(part, present)
where not present;
```

If anything is missing, run **every** file in `migrations/`, in filename order, inside one
`begin; ... commit;`. They are safe to run again, and one error then leaves the database as
it was. Do not start part-way: `20261223000000_child_privacy.sql` needs the function from
`20261022000000_leaderboard.sql`, which a project may lack. That migration also replaces
existing usernames with pseudonyms, which cannot be undone, so export the data first.

## Required environment variables

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Older app versions call `complete_mission` after a mission; if the RPC is missing, rejects the
submitted objectives, or is rate-limited, the completion screen reports the save error
and offers retry/reset actions instead of pretending progress was stored. 

## Auth redirect configuration

In Supabase Dashboard → Authentication → URL Configuration:

- Set **Site URL** to your production origin (for example `https://your-app.vercel.app`).
- Add these **Redirect URLs** for production and local development:
  - `https://your-app.vercel.app/auth/callback`
  - `https://your-app.vercel.app/auth/confirm`
  - `https://your-app.vercel.app/auth/recovery`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/confirm`
  - `http://localhost:3000/auth/recovery`

The app refreshes sessions in `src/proxy.ts`, exchanges OAuth/PKCE codes in
`/auth/callback`, and verifies email confirmation links in `/auth/confirm`.
Recovery links use `/auth/recovery`, which accepts `token_hash`, a PKCE `code`, or
implicit-flow fragment tokens and then redirects to `/reset-password`.

### Required email template change for SSR

The default Supabase confirmation link returns the session in a URL fragment, which
server-side code cannot read. For SSR, update **Confirm signup** in the Supabase email
templates to send the token hash to `/auth/confirm`:

```html
<h2>Confirm your email address</h2>
<p>Follow the link below to confirm this email address and finish signing up.</p>
<p>
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/">
    Confirm email address
  </a>
</p>
```

Keep `next=/` (or another relative path). Do not point `next` at `/auth/callback`; that
route expects an OAuth/PKCE `code` and cannot verify a `token_hash`. The confirmation
route verifies the hash, writes the session cookies, and redirects into the app.

### Password recovery email template

The app supports both recovery methods:

- **6-digit code** entered on `/forgot-password`
- **Recovery link** to `/auth/recovery`

Update **Reset Password** in the Supabase email templates to include both the token
and a server-verifiable link:

```html
<h2>Reset your password</h2>
<p>Enter this 6-digit code in EcoSim:</p>
<p style="font-size: 24px; letter-spacing: 6px;"><strong>{{ .Token }}</strong></p>
<p>Or follow this link to choose a new password:</p>
<p>
  <a href="{{ .SiteURL }}/auth/recovery?token_hash={{ .TokenHash }}&type=recovery">
    Reset password
  </a>
</p>
```

The code path requires `{{ .Token }}` in the template and an email OTP length of 6
(Authentication → Providers → Email → Email OTP Length), matching the app's 6-digit
input. The link path uses `/auth/recovery`, which verifies the token hash, creates the
recovery session, and redirects to `/reset-password`. The same route also accepts
Supabase's default PKCE `code` links and implicit-flow fragment tokens.

## Child privacy migration

`20261223000000_child_privacy.sql` **overwrites every existing username** with a random
pseudonym and cannot be undone. It also removes client write access to `profiles`, closes
`get_leaderboard` to clients, and adds `delete_my_account()`. Until it is applied, the
**Delete account** button in Settings reports that the account was not deleted.

## Roles, schools and classes

`20261224000000_roles_classes.sql` adds `profiles.role` (`student` by default), `schools`,
`classes`, `class_codes` and `class_members`. Clients cannot write any of them directly:
classes are changed through `create_class`, `join_class` and `remove_class_member`.

Appoint a teacher in the SQL editor, after they have signed up and you have verified who
they are. A teacher can read the progress of every student who joins their class.

```sql
insert into public.schools (name) values ('Nama Sekolah') returning id;

update public.profiles
set role = 'teacher', school_id = '<school id>'
where id = (select id from auth.users where email = 'guru@example.com');
```

To remove access, set `role` back to `student`. Deleting a teacher's account also deletes
their classes and memberships, but not the students' own progress.

`src/test/rls.test.ts` checks these rules on an embedded Postgres (part of `npm test`).

## Quiz and reflection

`20261226000000_quiz_reflection.sql` adds `lesson_catalog`, `quiz_attempts`, `reflections`, `submit_quiz()` and `save_reflection()`. Until it is applied the app scores quizzes in the browser and says they are not saved. When you change a correct answer in `src/data/lessons.ts`, update `lesson_catalog` in a new migration.

## Student accounts

`20261228000000_student_accounts.sql` lets a teacher issue accounts that sign in with class code, number and PIN at `/student-login`. The app server needs `SUPABASE_SERVICE_ROLE_KEY` (Project Settings -> API). That key bypasses all security: set it only as a server environment variable, never with a `NEXT_PUBLIC_` prefix, and never commit it.

The accounts use addresses at `students.vrass.invalid`, which cannot receive mail. A teacher with issued accounts must delete them before deleting their own account. Deleting a class or school directly in SQL leaves its students' auth users behind: delete the students first.

## Class results

`20261229000000_class_results.sql` adds `class_results()`, used by the teacher's results page. Until it is applied that page says results cannot be loaded.

## Server achievements

`20261227000000_server_achievements.sql` adds `claim_achievements()` and stops clients from inserting achievements. Deploy the app first, then apply it: an older app version would silently stop unlocking achievements.

## Mission attempts

`20261225000000_mission_attempts.sql` adds `mission_attempts` and `submit_attempt()`, which
replays a player's actions on the server, and closes direct client access to
`complete_mission`. The app falls back to `complete_mission` while this migration is not
applied, so deploy the app first and apply the migration afterwards.

The current app does not call `submit_attempt`, and `20270104000000_security_hardening.sql` closes it.

When you change the old step-by-step rules or add a mission, update `mission_catalog` (including `starting_credits`
and `starting_energy`). When you change action costs, effects or difficulty presets in
`src/lib/gameplay`, update `replay_mission` in a new migration. `src/test/attempts.test.ts`
fails if they differ.

## Level 1 with rounds

`20261231000000_stage_b_level_one.sql` adds `replay_stage_b()` and `submit_stage_b()`, used by
mission level 1 (`/play/west-java/1`), and moves the completion rules of `complete_mission`
into `record_mission_completion()` so both games share them. It is additive: apply it before
or together with the app release. Until it is applied level 1 still plays, but says
saving is not active. When you change a rule in `src/lib/gameplay/stage-b.ts`, update
`replay_stage_b` in a new migration. `src/test/stage-b-server.test.ts` fails if they differ.

## Lead Researcher achievement

`20270102000000_reachable_lead_researcher.sql` lowers "Lead Researcher" from 1000 to 650
research points, the most the two missions give, and grants it to players who already have
them. Apply it together with the app release, which shows the new number.

## Level 2 in seasons

`20270101000000_stage_b_level_two.sql` adds `replay_stage_l2()` and `submit_stage_l2()`, used
by mission level 2 (`/play/west-java/2`), and makes level 1 wins record 50 trees (including
earlier ones) so tree achievements count them. Level 2 wins record 100. It is additive: apply
it before or together with the app release. The logged forest block follows from the attempt
id, in `blockForAttempt()` and in `submit_stage_l2`. When you change a rule in
`src/lib/gameplay/stage-l2.ts`, update `replay_stage_l2` in a new migration.
`src/test/stage-l2-server.test.ts` fails if they differ.

## App feedback

Testers send a short form, as guests or signed in: from `/feedback`, or from a popup shown once after the first mission won on a device. It is stored without an account or name. Only you can read it, in the SQL editor:

```sql
select created_at, role, ease, fun, comment from public.app_feedback order by created_at desc;
select role, count(*), round(avg(ease), 1) as ease, round(avg(fun), 1) as fun from public.app_feedback group by role;
```

`ease` and `fun` run from 1 (poor) to 3 (good). It needs `20270103000000_app_feedback.sql`. Anyone can call `submit_feedback`, so it takes at most 60 a minute from everyone together; delete junk rows in the table editor.

A guest or student sends it from the popup after a first won mission, from `/feedback`, or
from the link on the result screen.

## Security hardening

`20270104000000_security_hardening.sql` closes `submit_attempt`, limits saved attempts to
150 an hour per user and feedback to 500 a day, makes each wrong-PIN lock longer (15, 30,
60 minutes, up to a day), and takes table write privileges away from clients. A teacher's
new PIN unlocks a locked student.
