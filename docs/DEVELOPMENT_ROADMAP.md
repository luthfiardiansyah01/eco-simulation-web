# Development roadmap

> Verified against commit `2771a34` on `main`, 23 December 2026. No dates or estimates are given.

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
| 3b. Teacher results | Progress, first and best quiz score and reflections per student; CSV export | (this change) |

## Next

| Step | Content | Done when | Needs |
|---|---|---|---|
| **Now: confirm the database** | Check which migrations are applied; apply the rest in order; appoint one test teacher | The check query in [DATABASE_DESIGN.md](DATABASE_DESIGN.md#migrations) returns true for all | Supabase access |
| **Teacher review of lessons** | Check the text in `src/data/lessons.ts` and `src/lib/gameplay/effects.ts` | A teacher has approved it | A teacher |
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

Remove the unused `phaser` dependency and update `README.md` (L1), unify the name (L2), correct the tutorial (L3), translate the level-order error (L6), remove the `complete_mission` fallback once migrated (L7), limit attempt rows on replay (M3).

## Open decisions

| Decision | Blocks | Current assumption |
|---|---|---|
| Curriculum or reference material | Final lesson text | None; the drafts need teacher review |
| Distribution: Play Store, APK or web | 5 | Play Store |
| Offline requirement | Design | Online only |
| Community versus government views | 4 | One `viewer` role |

## Dependencies

```mermaid
flowchart LR
  D[Confirm database] --> T[3 Teacher]
  T --> V[4 Viewers]
  T --> M
```
