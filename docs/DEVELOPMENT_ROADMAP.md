# Development roadmap

> Mission game sections updated against commit `befaf37`, home page and guide sections against `98521e3`, and motion sections against `59b9615`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. No dates or estimates are given. Done and next steps updated at `b212836`, 26 December 2026. Live database status updated at `5b0fb06`, 27 December 2026. Front pages and flood region updated at `2d1b6db`, and the flood data next step at `7268214`, and the stakeholder list and region cards at `c60f7e2`, 27 December 2026.

Each item is its own branch and pull request. The owner merges.

## Done (merged)

| Step | Content | PR |
|---|---|---|
| 0. Child safety | Pseudonyms, closed leaderboard, account deletion, privacy page, build in CI | #5 |
| 1. Role foundation | Roles, schools, classes, row level security tests, guarded `/teacher` | #6 |
| 2a. Attempt history | Verified replay, completed, failed and abandoned runs | #7 |
| Documentation | `docs/` | #8 |
| Baseline migration | Migrations build an empty database, checked against `schema.sql` | #9 |
| 2b. Quiz and reflection | Objective, quiz and reflection per mission, scored and stored | #10 |
| 2c. Feedback and rewards | Cause and effect after each action; server-granted achievements; honest reward list | #11 |
| 2d. Phone gameplay | Upright and sideways layouts, larger text | #12 |
| 3a. Student accounts | Teacher creates classes and accounts; class code, number and PIN sign-in | #13 |
| 3b. Teacher results | Progress, first and best quiz score and reflections per student; CSV export | #14 |
| Clearer screens | Plain wording and navigation for students and teachers | #15 |
| Clearer gameplay | Guidance and fewer taps | #16 |
| Two-round missions | Level 1 and level 2 redesigned, verified on the server, old screen removed | #17–#22 |
| Test fix | Date-independent flood clock test | #23 |
| Game documentation | Docs describe the two-round missions | #24 |
| Reachable achievement | "Lead Researcher" asks for 650 points | #25 |
| Exit confirmation | Asks before an unfinished or unsaved game is left | #26, #27 |
| Exit confirmation documentation | Docs describe when a player is asked | #28 |
| Flood page guide | First-visit guide with driver.js | #29 |
| Home page | One main choice, roles, Online/Offline badge | #30 |
| Home page guide | driver.js guide replaces the eight-screen tutorial | #31 |
| Home and guide documentation | Docs describe both | #32 |
| Motion | Reduce-motion setting, game effects, page transitions, quiz, profile and flood monitor | #33–#38 |
| Motion documentation | Docs describe it | #39 |
| Home page motion | Press, entrance and background motion on the home page | #40 |
| Home page motion documentation | Docs describe it | #41 |
| Phone check | The owner tried the app on a phone and reported no problem (25 December 2026; model not recorded) | — |
| Tester feedback | Form, table and popup after a first win | #43, #44 |
| Security audit | Open redirect and other fixes; hardening migration | #45 |
| QA pass | 404 page, profile error, tap sizes | #46 |
| Documentation | Feedback, security and QA | #47 |
| Label contrast | "DATA SIMULASI" readable in the light theme | #48 |
| Live database | Migrations applied and checked; the owner reports trying the teacher, student, mission and feedback flows (27 December 2026) | — |
| Front pages | Email sign-up link, river illustration, role characters | #50–#52 |
| Flood region | Moved to the Citarum in Greater Bandung | #53 |
| Cikapundung stakeholders | Information list for Dago on `/flood` | #55 |
| Region cards | Whole artwork shown; labels below the picture | #56 |

## Next

| Step | Content | Done when | Needs |
|---|---|---|---|
| **First: protect the data** | Delete the test accounts; export the database and try a restore; turn on two-step sign-in; protect `main` | A restore has worked once | Supabase, Vercel and GitHub access |
| **Official flood data** | Ask BBWS Citarum for permission and a feed; replace the demo thresholds and travel times with theirs. A request letter is drafted; it is not recorded as sent | A test feed shows in official-data mode | BBWS Citarum |
| **Then: trial with students** | 3 to 5 students play both missions without help; note where they stop and whether they can explain why | Coins and wording adjusted from what was seen | Students |
| **Teacher review of lessons** | Check `src/data/lessons.ts` and the clues and explanations in both games, including whether one round may stand for a season | A science teacher has approved them | A teacher |
| **Try on a real phone** | Play both missions on a low-end Android phone | No unreadable text or hidden control | Test device |

## Later

| Step | Content | Done when | Needs |
|---|---|---|---|
| 3c. Assignments | Give a mission to a class, with an optional due date | Students see it and the teacher sees who finished | 3a and 3b tried on a real project |
| 4. Read-only views | Aggregates for community and government | No write path and no individual data | Real usage data; minimum group size |
| 5. Mobile release | Distribution choice, device testing, error monitoring, single brand name | Passes the release conditions in [MVP_SCOPE.md](MVP_SCOPE.md) | Store account decision |

More missions and regions can be added alongside step 2, once the learning format is settled.

Steps 0–3 form the MVP.

## Small items to fit in anywhere

Remove the unused `phaser` dependency (L1), unify the name (L2), translate the level-order error (L6), remove the `complete_mission` fallback and other unused code (L5, L7), limit attempt rows on replay (M3).

## Open decisions

| Decision | Blocks | Current assumption |
|---|---|---|
| Curriculum or reference material | Final lesson text | None; the drafts need teacher review |
| Distribution: Play Store, APK or web | 5 | Play Store |
| Offline requirement | Design | Online only; the friendly offline screen in the APK is deferred (25 December 2026) |
| Community versus government views | 4 | One `viewer` role |

## Dependencies

```mermaid
flowchart LR
  D[Confirm database] --> T[3 Teacher]
  T --> V[4 Viewers]
  T --> M
```
