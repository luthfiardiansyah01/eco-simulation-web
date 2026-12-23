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
| 2d. Phone gameplay | Upright and sideways layouts, larger text | (this change) |

## Next

| Step | Content | Done when | Needs |
|---|---|---|---|
| **Now: confirm the database** | Check which migrations are applied; apply the rest in order; appoint one test teacher | The check query in [DATABASE_DESIGN.md](DATABASE_DESIGN.md#migrations) returns true for all | Supabase access |
| **Teacher review of lessons** | Check the text in `src/data/lessons.ts` and `src/lib/gameplay/effects.ts` | A teacher has approved it | A teacher |
| **Try on a real phone** | Play both missions on a low-end Android phone | No unreadable text or hidden control | Test device |

## Later

| Step | Content | Done when | Needs |
|---|---|---|---|
| 3. Teacher platform | Class screens, student accounts without email, aliases, assignments, reports, export | A teacher runs one session alone, on laptop and phone | 2b; decision on student accounts |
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
| How students get accounts | 3 | Issued by school, no email |
| How teachers identify students | 3 | A per-class alias only the teacher sees |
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
