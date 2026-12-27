# API specification

> Mission game sections updated against commit `20997f5`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. There is no versioned public API. The application uses two route handlers, two auth redirect routes, Supabase Auth, direct table reads and database functions. Feedback and closed functions updated at `b212836`, 26 December 2026. Flood post names updated at `7268214`, 27 December 2026.

# HTTP routes

## GET `/api/flood/live`

Relays official water levels. Source: `src/app/api/flood/live/route.ts`. No authentication. Outside the MVP.

| Condition | Status | Body |
|---|---|---|
| `FLOOD_LIVE_URL` missing, invalid or not HTTPS | 200 | `{ "configured": false }` |
| Provider fails or times out (8 s) | 502 | `{ "configured": true, "error": "upstream" }` |
| Provider answer unreadable | 502 | `{ "configured": true, "error": "format" }` |
| Success | 200 | `{ "configured": true, "updatedAt": <ms>, "posts": { "upstream", "midstream", "downstream" } }` |

A post is `null` or `{ waterLevelCm, rainfallMmH, raining, status }`, with `status` one of `normal`, `waspada`, `siaga`, `awas`. Success is cached for 60 s. `FLOOD_LIVE_TOKEN`, if set, is sent to the provider as a bearer token. The expected provider format is documented in `src/lib/flood/live/payload.ts`; **no real provider is connected.** In the provider format the posts are `majalaya` (upstream), `sapan` (midstream) and `dayeuhkolot` (downstream), on the Citarum in Greater Bandung.

## GET `/api/flood/rain`

Relays WeatherAPI.com rainfall. Source: `src/app/api/flood/rain/route.ts`. No authentication. Outside the MVP.

| Condition | Status | Body |
|---|---|---|
| `WEATHERAPI_KEY` missing | 200 | `{ "configured": false }` |
| All three locations fail | 502 | `{ "configured": true, "error": "upstream" }` |
| Success | 200 | `{ "configured": true, "fetchedAt": <ms>, "locations": { ... } }` |

A location is `null` or `{ observedAt, currentMm, condition, nextMaxMm, nextMaxChance }`. Cached in memory for 10 minutes per server instance.

## GET `/auth/callback`

Query `code`, optional `next`. Exchanges the code for a session and redirects to `next` (same origin only). Failure redirects to `/login?error=auth_callback_failed`.

## GET `/auth/confirm`

Query `code`, or `token_hash` with `type`, optional `next`. Verifies an email or recovery link. Failure redirects to `/login` or `/forgot-password` with an error code.

`/auth/recovery` is a client page, not an API.

## POST `/api/student/login`

Body `{ "code", "number", "pin" }`. Same-origin only. Checks the PIN with `verify_student_pin`, then creates the session with a one-time token. Sets the auth cookies.

| Status | Body |
|---|---|
| 200 | `{ "ok": true }` |
| 400, 401, 403 | `{ "error": "invalid" }` |
| 429 | `{ "error": "locked" }` (five wrong PINs, 15 minutes) |
| 503 | `{ "error": "unavailable" }` |

## POST `/api/teacher/students`

Body `{ "classId", "aliases": string[] }` with 1 to 40 aliases. Same-origin, signed-in teacher who owns the class. Returns `{ "students": [{ "alias", "number", "pin" }], "requested" }`; PINs are returned only here and by a reset. Errors: 400 `invalid`, 401 or 403 `forbidden`, 503 `unavailable`.

Both routes need `SUPABASE_SERVICE_ROLE_KEY` on the server.

# Supabase Auth used by the app

`signUp`, `signInWithPassword`, `signOut`, `getUser`, `getClaims`, `getSession`, `setSession`, `resetPasswordForEmail`, `verifyOtp`, `exchangeCodeForSession`, `updateUser`.

# Direct table access

| Table | Operation | Used by |
|---|---|---|
| `achievements` | select | `src/lib/supabase/achievements.ts` |
| `user_achievements` | select (upsert only before `20261227000000`) | same |
| `user_progress` | select | `src/lib/supabase/progress-server.ts` |
| `reflections` | select own | `src/lib/supabase/lessons-server.ts` |
| `profiles` | select `role` | `src/lib/auth/roles.ts` |

# Database functions

Called with `supabase.rpc(name, params)`.

## `submit_attempt` (closed to clients)

Revoked by `20270104000000`; the app does not call it. Its replay rules are kept and tested.

For app versions from before the two-round games. The current app uses `submit_stage_b` and `submit_stage_l2` below.

| Parameter | Type |
|---|---|
| `p_attempt_id` | uuid, chosen by the client; retries with the same id are stored once |
| `p_region_id`, `p_level` | text, integer |
| `p_difficulty` | `easy`, `normal`, `hard` |
| `p_actions` | text[], 1 to 1000 of `clean_waste`, `plant_tree`, `scan_water`, `deploy_drone`, `build_filter`, `open_map`, `analyze_area`, `return_base` |
| `p_duration_seconds` | integer, clamped to 0–86400 |
| `p_reason` | `completed`, `failed`, `abandoned` |

Returns `{ "outcome": "...", "progress": <user_progress row or null> }`. The server decides completion by replaying the actions.

| Error code | Cause |
|---|---|
| `28000` | Not signed in |
| `22023` | Invalid attempt, difficulty, action or mission |
| `P0001` | Unaffordable action; previous level not completed; completion cooldown (30 s); more than 120 attempts in an hour for an unfinished run |

## `submit_stage_b` (signed-in users)

Used by mission level 1 (`20261231000000`). Takes `p_attempt_id`, `p_difficulty` (`easy`, `normal`, `hard`), `p_actions` (1 to 12 of `angkut`, `edukasi`, `ipal`, `tanam`, `aerator`, `rain`), `p_duration_seconds` and `p_reason`, and returns the same shape as `submit_attempt`. A game with two rains and water quality of at least 80 completes `west-java` level 1. Errors: `28000`, `22023` invalid attempt or action, `P0001` cooldown or rate limit.

## `submit_stage_l2` (signed-in users)

Used by mission level 2 (`20270101000000`). Same parameters and result as `submit_stage_b`, with `p_actions` of `drone`, `patroli1` to `patroli3`, `usaha`, `asli`, `cepat` and `musim`. The logged block follows from `p_attempt_id`. A game with two seasons and habitat of at least 80 completes `west-java` level 2, which requires level 1.

## `submit_quiz` and `save_reflection` (signed-in users)

`submit_quiz(p_attempt_id uuid, p_region_id text, p_level integer, p_answers integer[])` takes one zero-based option index per question and returns `{ "score", "total" }`. A repeated id returns the first result. Errors: `28000`, `22023` invalid submission, `P0001` more than 30 submissions in an hour.

`save_reflection(p_region_id text, p_level integer, p_body text)` returns nothing and replaces the player's reflection for that mission. The text is trimmed and must be 1 to 1000 characters (`22023`).

## `claim_achievements` (signed-in users)

Takes no parameters. Grants every achievement the caller has earned according to stored progress and completed missions, and returns the newly granted ids as a JSON array. Error: `28000`.

## Student account functions

| Function | Caller | Returns |
|---|---|---|
| `register_student(p_teacher_id, p_class_id, p_student_id, p_alias)` | server key only | `{ number, pin }`; at most 50 per class |
| `verify_student_pin(p_code, p_number, p_pin)` | server key only | `{ status: ok, invalid or locked, student_id }` |
| `reset_student_pin(p_student_id)` | the class teacher | new PIN |
| `delete_student(p_student_id)` | the class teacher | nothing; deletes the account and its data |
| `teaches_account(p_student_id)` | signed in | whether the caller manages the account |
| `set_student_pin(p_student_id)` | internal | |

`join_class` and `remove_class_member` refuse issued accounts, and `delete_my_account` refuses a teacher who still has some.

## `submit_feedback` (guests and signed-in users)

`20270103000000`. Takes `p_id`, `p_role` (`student`, `teacher`, `resident`), `p_ease` and `p_fun` (1 to 3) and `p_comment` (up to 300 characters, optional). The same id is stored once. At most 60 a minute and 500 a day, from everyone together. No client can read the table.

## `class_results` (the class teacher)

`class_results(p_class_id uuid)` returns a JSON array with one item per current class member and mission that has any data: `studentId`, `regionId`, `level`, `completed`, `attempts`, `firstScore`, `bestScore`, `total`, `quizTries`, `reflection`, `lastActivity`. It runs under the caller's row level security. Error: `42501`.

## Other functions

| Function | Caller | Returns | Notes and errors |
|---|---|---|---|
| `delete_my_account()` | signed in | nothing | Deletes the caller and all their data. `28000` |
| `create_class(p_name text)` | teacher with a school | class id | `42501` if not allowed. Name 1–80 characters |
| `join_class(p_code text)` | student | class id | Case and spaces ignored. `42501`, `22023` unknown code |
| `remove_class_member(p_class_id, p_student_id)` | class teacher, or the student | nothing | `42501` |
| `my_school_id()`, `teaches_class()`, `teaches_student()`, `in_class()` | signed in | value about the caller | Used by policies |
| `complete_mission(...)` | **closed to clients** by `20261225000000` | progress row | Checks the metrics, then calls `record_mission_completion`. Used inside the database only |
| `get_leaderboard(p_limit)` | **closed to clients** by `20261223000000` | ranking rows | Adapter remains, unused by any page |
| `replay_mission(...)`, `replay_stage_b(...)`, `replay_stage_l2(...)`, `record_mission_completion(...)`, `random_pseudonym()`, `handle_new_user()` | internal | | Not callable by clients |

The teacher screen calls `create_class` and `remove_class_member`. No screen calls `join_class` yet.

# Proposed (not built, no signatures defined)

- Assign missions to a class.
- Read-only aggregated statistics for viewers.

# Conventions for new work

Check the caller inside every security definer function, set `search_path`, revoke from `public` and `anon` and grant only what is needed, and add a case to `src/test/rls.test.ts`. A route handler may export only the names Next.js allows.
