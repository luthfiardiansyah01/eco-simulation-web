# Technical audit

> Verified against commit `2771a34` on `main`, 23 December 2026.

**Method:** reading the source and SQL, running the unit tests, and probing the SQL on an embedded Postgres (PGlite) with imitated Supabase roles. Nothing was tested against a real Supabase project, a deployment or an Android device.

**Summary:** the base is sound enough to build on. The mission rules are pure and tested, progress is verified on the server, and row level security is covered by tests. The largest gaps are learning content and assessment, class screens, and database setup and deployment that cannot yet be reproduced or confirmed.

## High

| ID | Finding | Evidence | Suggested action |
|---|---|---|---|
| H1 | **The migrations cannot create a database.** The first one fails with `relation "public.profiles" does not exist`. No migration creates `profiles`, `user_progress`, `mission_results` or the signup trigger. So `supabase db reset` or `db push` on an empty project fails, although `supabase/README.md` suggests it. `supabase/config.toml` also points to a missing `seed.sql` | Probe on PGlite; `supabase/migrations/`, `supabase/schema.sql` | Add a baseline migration; until then use only `schema.sql` for new projects |
| H2 | **The production database state is unknown.** If the four migrations from `20261223` onwards are not applied, real names derived from emails may still be publicly readable | No record in the repository | Check in the Supabase SQL editor; see [DATABASE_DESIGN.md](DATABASE_DESIGN.md#migrations) |
| H3 | **No environmental learning or assessment system**, which is an MVP priority | No tables, components or content for objectives, quizzes or reflection | Build next |
| H4 | **Child consent is stated but not enforced.** The privacy page requires parent, guardian or teacher permission; sign-up asks for an email and password only | `src/app/privacy/page.tsx`, `LoginForm.tsx` | School-issued student accounts; legal review |

## Medium

| ID | Finding | Evidence |
|---|---|---|
| M1 | A signed-in user can insert any achievement for themselves, so achievements are not proof of anything | Policy `Users can insert own achievements`; confirmed by probe |
| M2 | Server verification proves a sequence is legal and affordable, not that a person played it. A script sending a winning list passes | `submit_attempt` |
| M3 | Replaying a completed mission is not rate limited. 150 rapid replays created 150 rows | Probe; `20261225000000_mission_attempts.sql` |
| M4 | Teachers see only random pseudonyms, so they cannot tell students apart | `profiles.username` |
| M5 | No screens to create or join a class. No way to rename or delete a class or replace its code | `20261224000000_roles_classes.sql` |
| M6 | Only two missions. Central and East Java are hard-coded as locked although the UI says finishing a region unlocks the next | `src/data/regions.ts`, `src/app/region/page.tsx` |
| M7 | Listed rewards (filters, drone fleet) are never granted: `unlocked_items` stays empty | `complete_mission` |
| M8 | Gameplay is hard to read on phones: forced landscape, a 150 px side panel and 8–10 px text | `GameplayClient.tsx` |
| M9 | The Android app is a remote WebView using `server.url`, which Capacitor intends for live reload. Store acceptance is a risk. A comment there still says to replace the address | `capacitor.config.ts` |
| M10 | Mission data and rules are kept in two places: TypeScript and SQL. A test catches drift, but every change needs both | `replay_mission`, `mission_catalog`, `src/test/attempts.test.ts` |
| M11 | No error monitoring or product analytics | No such dependency or code |

## Low

| ID | Finding |
|---|---|
| L1 | `phaser` is an unused dependency, and `README.md` calls it the gameplay engine |
| L2 | Branding mixes `EcoSim` (manifest, service worker, offline page, `README.md`) and `VRASS` |
| L3 | The tutorial says the action panel is on the right; it is at the bottom (`OnboardingTutorial.tsx`) |
| L4 | The "plant 50 trees" achievement also counts the 23 trees present at the start |
| L5 | The first log entries in gameplay are fixed text, not produced by the simulation |
| L6 | The "level must be completed first" database error is shown untranslated in English |
| L7 | Leftovers: the `complete_mission` fallback, the unrouted leaderboard component and adapter |
| L8 | The `screen-orientation` Capacitor plugin is installed but the app uses its own bridge |
| L9 | Minimum password length is 6 |
| L10 | Flood route handlers have no rate limit; the rain cache is per server instance |
| L11 | A run lost by closing the tab or app is not recorded |
| L12 | CI does not build the Android app |

## Flood module (outside the MVP)

Recorded so they are not forgotten if official mode is revived:

- The alert sound can repeat after a brief feed failure, because an unknown state is passed on as `normal` (`LiveView.tsx`).
- One `updatedAt` covers all posts, so one stuck sensor can look current (`live/payload.ts`).
- Vibration cannot be switched off in official mode.
- No data source is connected; permission from the data owner is needed.

## Already resolved

| Earlier problem | Fixed by |
|---|---|
| Usernames copied from email addresses | `20261223000000_child_privacy.sql` |
| Public leaderboard | Same migration, `src/app/leaderboard/page.tsx` |
| Users could rename themselves publicly | Same migration |
| No account deletion | `delete_my_account()`, `DeleteAccount.tsx` |
| No roles, schools or classes | `20261224000000_roles_classes.sql` |
| Server trusted final mission numbers | `20261225000000_mission_attempts.sql` |
| No attempt history | Same migration |
| CI did not build the app; no database tests | `.github/workflows/e2e.yml`, `src/test/rls.test.ts` |

These are fixed **in code**. Whether they are live depends on H2.
