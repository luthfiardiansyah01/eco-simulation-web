# Technical audit

> Findings about the mission games updated against commit `befaf37`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. H1 was resolved afterwards. Live database status updated at `5b0fb06`, 27 December 2026.

**Method:** reading the source and SQL, running the unit tests, and probing the SQL on an embedded Postgres (PGlite) with imitated Supabase roles. Nothing was tested against a real Supabase project, a deployment or an Android device.

**Summary:** the base is sound enough to build on. The mission rules are pure and tested, progress is verified on the server, and row level security is covered by tests. The largest gaps are learning content and assessment, class screens, and database setup and deployment whose live state cannot yet be confirmed.

## High

| ID | Finding | Evidence | Suggested action |
|---|---|---|---|
| H2 | **Migrations are applied by hand, and nothing records which have run.** Until 27 December 2026 the live database lacked everything after `20261023000000` while earlier reports said otherwise. Now applied | Read-only check of the live project | After each migration, run the check in [`supabase/README.md`](../supabase/README.md#check-what-a-project-has) |
| H3 | **Learning content is a draft.** Objectives, quizzes, reflections, clues and cause-and-effect sentences have had no teacher review, and no students have tried the two-round games | `src/data/lessons.ts`, `src/lib/gameplay/stage-b.ts`, `stage-l2.ts`, the two game screens | Teacher review and a trial with 3 to 5 students |
| H4 | **Child consent is not enforced for email sign-up.** School-issued accounts exist, but anyone can still register with an email and password | `LoginForm.tsx`, `src/app/privacy/page.tsx` | Decide whether email sign-up stays open to students; legal review |
| H5 | **The winning paths are narrow.** Computed over every plan: level 1 wins are 11 of 306 (easy), 3 of 236 (normal), 2 of 191 (hard); level 2 15 of 1152, 11 of 1124, 3 of 893. Students may give up | `src/lib/gameplay/stage-b.ts`, `stage-l2.ts` | Watch a trial; add coins if needed (needs a migration) |

## Medium

| ID | Finding | Evidence |
|---|---|---|
| M2 | Server verification proves a plan is legal and affordable, not that a person played it. A script sending a winning plan passes. In level 2 the script can also derive the logged block from the id it chooses | `submit_stage_b`, `submit_stage_l2`, `submit_attempt` |
| M3 | Replaying a completed mission is not rate limited. 150 rapid replays created 150 rows | Probe; `20261225000000_mission_attempts.sql` |
| M5 | No screen to join a class with a code, and no way to rename or delete a class or replace its code | `TeacherClasses.tsx` |
| M6 | Only two missions. Central and East Java are hard-coded as locked and shown as coming soon | `src/data/regions.ts`, `src/app/region/page.tsx` |
| M9 | The Android app is a remote WebView using `server.url`, which Capacitor intends for live reload. Store acceptance is a risk. A comment there still says to replace the address | `capacitor.config.ts` |
| M10 | Mission rules are kept in two places: TypeScript and SQL. Tests catch drift, but every change needs both and a migration | `replay_stage_b`, `replay_stage_l2`, `replay_mission`, the `*-server` and `attempts` tests |
| M11 | No error monitoring or product analytics | No such dependency or code |

## Low

| ID | Finding |
|---|---|
| L1 | `phaser` is an unused dependency, and `README.md` calls it the gameplay engine |
| L2 | Branding mixes `EcoSim` (manifest, service worker, offline page, `README.md`) and `VRASS` |
| L4 | Older app versions still count the trees present at the start towards "plant 50 trees"; the current games record only planted trees |
| L5 | Unused code remains: `src/lib/gameplay/effects.ts` is referenced only by a test, and the step-by-step rules exist only for server parity |
| L6 | The "level must be completed first" database error is shown untranslated in English |
| L7 | Leftovers: the `complete_mission` fallback, the unrouted leaderboard component and adapter |
| L8 | The `screen-orientation` Capacitor plugin is installed but the app uses its own bridge |
| L9 | Minimum password length is 6 |
| L10 | Flood route handlers have no rate limit; the rain cache is per server instance |
| L11 | A run lost by closing the tab or app is not recorded |
| L12 | CI does not build the Android app |
| L13 | A win can still be lost without a question if the tab is closed while saving, or if the session expired (shown as a guest) |
| L14 | Motion added in #33–#40 (canvas effects, view transitions, falling leaves, the endlessly drifting blurred background on the home page) was reported fine by the owner on a phone (25 December 2026), but has not been measured, and the phone model is not recorded, so performance on low-cost devices is still unconfirmed |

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
| M1: a user could give themselves any achievement (rows inserted before remain) | `20261227000000_server_achievements.sql` |
| M8 and L3: forced landscape, 8–10 px text, outdated tutorial layout | The two-round game screens are built upright with larger text, and the tutorial modal was replaced by a guide on the real controls (`src/lib/home-tour.ts`); not yet tried on a physical phone |
| M7: listed rewards were never granted | `src/data/regions.ts` now lists only points, badges and the level unlock; `unlocked_items` stays unused |
| M12: "Lead Researcher" needed more points than the missions give | `20270102000000_reachable_lead_researcher.sql`, `src/test/achievements.test.ts` |
| M13: an unfinished mission, or a win that failed to save, could be left without a question | `src/components/game/useExitGuard.tsx`, `e2e/navigation.spec.ts`, `e2e/mission-auth.spec.ts`; the Android back button is not yet tried on a device |
| H1: migrations could not create a database from empty | `20261011000000_baseline.sql`, `src/test/migrations.test.ts` |
| `schema.sql` left table write grants on `user_progress` (row level security still refused writes) | `supabase/schema.sql` |
| No account deletion | `delete_my_account()`, `DeleteAccount.tsx` |
| No roles, schools or classes | `20261224000000_roles_classes.sql` |
| Server trusted final mission numbers | `20261225000000_mission_attempts.sql` |
| No attempt history | Same migration |
| CI did not build the app; no database tests | `.github/workflows/e2e.yml`, `src/test/rls.test.ts` |

These are fixed **in code**. Whether they are live depends on H2.

## Security audit, 26 December 2026

Based on the code, `supabase/schema.sql` on an embedded Postgres, and `npm audit`, from `6d8716d`. The live Supabase project, its Auth settings and the Vercel project were **not** inspected, and no attack was run against production.

### Fixed

| Severity | Finding | Fix |
|---|---|---|
| Medium | Open redirect: `next=/..//other.site` passed the same-origin check and led to another host after a sign-in or recovery link (`src/lib/safe-redirect.ts`); it needs a valid code in the same link | Paths starting with `//` are refused |
| Medium | The old `submit_attempt` let a signed-in user finish both missions with the old, easier rules | Execute revoked |
| Medium | A won mission could be resent without limit, filling the attempt history | 150 attempts an hour per user |
| Medium | PIN guessing stayed cheap: every lock was 15 minutes | 15, 30, 60 minutes and so on, up to a day |
| Medium | No framing, content type or referrer headers (`next.config.ts`) | Added |
| Medium | Vulnerable packages in build tooling (17 advisories) | `npm audit fix`, without `--force`; 2 moderate remain |
| Low | The recovery page showed any text put in the link | Only its own messages |
| Low | Feedback had a limit per minute only | 500 a day as well |
| Low | Android backups could copy the signed-in session | `allowBackup="false"`; needs a new APK |
| Low | A rain outage sent every visit to the provider | Failures are remembered for a minute |
| Low | Clients held write privileges that only row level security blocked | Revoked |

The database fixes need `20270104000000_security_hardening.sql`.

### Still open

- Anyone who knows a class code (classmates do) can lock a student out; the teacher's new PIN unlocks it.
- `/api/student/login` has no limit per address. Set one in the Vercel firewall.
- PINs are stored as salted SHA-256, quick to crack if the database leaked.
- No `script-src` policy yet; it needs nonces.
- A recovery link carrying someone else's tokens signs the visitor in to that account.
- Unused client code for `submit_attempt` and `complete_mission` remains in `src/lib/supabase/progress.ts`.
- To check by hand: Supabase Auth settings (email confirmation, password rules, CAPTCHA), two-step sign-in on GitHub, Vercel and Supabase, database backups, branch protection.

### Check the live database

Both rows must say `false`:

```sql
select proname, has_function_privilege('authenticated', oid, 'execute')
from pg_proc where pronamespace = 'public'::regnamespace
  and proname in ('submit_attempt', 'complete_mission');
```

## QA pass, 26 December 2026

Every page was opened at 360 px in Indonesian with the dark theme and in English with the light theme, on a production build with a mocked Supabase. No page overflowed, and no control lacked a name. Fixed in #46: the default English 404 page, a profile that stayed silent when achievements failed to load, controls of 16 to 23 px, and two tests that tapped before the page was ready.

Not checked: signed-in teacher and student flows against the live project, an Android device or APK, load from many users, and the lesson content. Left as is: most pages share one tab title, and breadcrumb links are small.

## Full audit, 27 December 2026

On 27 December 2026 the migrations were applied to the live project. A read-only check from outside then found every table present and closed to guests, and the public leaderboard refused. The owner reports trying, on the live site the same day, a teacher sign-in with a class, a student sign-in with class code and PIN, a won mission that saved, and a feedback message.

Measured on a production build with a mocked Supabase:

- **Accessibility:** axe (WCAG 2 A and AA) reported no violation on 17 pages in both themes. It cannot judge text over gradients. No screen reader test was made.
- **Speed**, at 4x slower CPU and slow 4G: home, both missions and the flood monitor loaded in 2.0 to 2.5 s, 270 to 374 KB.
- **Load**, 100 requests at once on one computer: no errors. This says nothing about the capacity of Vercel or Supabase.

Fixed since: the "DATA SIMULASI" label was hard to read in the light theme (#48).

Open:

- No backup or restore procedure, and no recovery plan.
- No error tracking, uptime check, alerts or record of teacher actions.
- Parental consent is stated in the privacy page but never asked for, and the page names no retention period. No review against PP 17/2025 has been made.
- `main` is not protected, and there are no release tags.
- Server functions ran in `iad1` (United States) while requests entered through Singapore.
- The `phaser` package and three functions in `src/lib/supabase/progress.ts` are unused.
- Some light-theme text is just under the contrast minimum, and much of the flood monitor is under 12 px.
