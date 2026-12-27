# Database design

> Mission game sections updated against commit `20997f5`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. Source: `supabase/schema.sql` and `supabase/migrations/`. **The state of any real database is not verified here.** Migrations and live state updated at `b212836`, 26 December 2026. Live database status updated at `5b0fb06`, 27 December 2026.

# Part 1: existing (Implemented in SQL)

## Relations

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  SCHOOLS ||--o{ PROFILES : "staff belong to"
  SCHOOLS ||--o{ CLASSES : has
  PROFILES ||--o{ CLASSES : teaches
  CLASSES ||--|| CLASS_CODES : has
  CLASSES ||--o{ CLASS_MEMBERS : has
  PROFILES ||--o{ CLASS_MEMBERS : joins
  PROFILES ||--o{ USER_PROGRESS : has
  PROFILES ||--o{ MISSION_RESULTS : has
  PROFILES ||--o{ MISSION_ATTEMPTS : has
  PROFILES ||--o{ USER_ACHIEVEMENTS : has
  ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : granted
```

`mission_catalog` is matched by `region_id` and `level`; there is no foreign key to it.

## Tables

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` (to `auth.users`), `username` unique, `role`, `school_id`, `created_at` | `role`: `student`, `teacher`, `viewer`, `admin` |
| `schools` | `id`, `name`, `created_at` | Created by an administrator in SQL |
| `classes` | `id`, `school_id`, `teacher_id`, `name`, `created_at` | |
| `class_codes` | `class_id`, `code` unique | Separate so only the teacher can read it |
| `class_members` | `class_id`, `student_id`, `joined_at` | |
| `student_accounts` | `student_id`, `class_id`, `number` (unique in class), `alias`, `pin_salt`, `pin_hash`, `failed_attempts`, `locked_until` | Accounts issued by a teacher |
| `user_progress` | `user_id`, `region_id` (unique together), `current_level`, `completed_levels[]`, `research_points`, `unlocked_items[]`, `updated_at` | `unlocked_items` is never filled |
| `mission_results` | `user_id`, `region_id`, `level` (unique together), final metrics, `research_points_earned`, `completed_at` | Latest result only; overwritten on replay |
| `mission_attempts` | `(user_id, id)` key, `region_id`, `level`, `difficulty`, `outcome`, `actions[]`, `final_state`, `duration_seconds`, `created_at` | `outcome`: `completed`, `failed`, `abandoned`. `actions` is the plan, including `rain` or `musim` for the two-round games. Duration is reported by the client |
| `mission_catalog` | `region_id`, `level`, `research_points`, `min_completion_seconds`, objective limits, `starting_credits`, `starting_energy` | Two rows: West Java levels 1 and 2. The limits and starting resources serve only older app versions |
| `lesson_catalog` | `region_id`, `level`, `answer_key[]` | Server answer key for the two quizzes |
| `quiz_attempts` | `(user_id, id)` key, `region_id`, `level`, `answers[]`, `score`, `total`, `created_at` | Every submission is kept |
| `reflections` | `(user_id, region_id, level)` key, `body` (1–1000 characters), `updated_at` | Writing again replaces it |
| `achievements` | `id`, `title`, `description`, `icon`, `condition_type`, `condition_value` | Seven seeded rows |
| `user_achievements` | `user_id`, `achievement_id`, `unlocked_at` | |

Deleting an auth user cascades to the profile and everything belonging to it. Deleting a teacher also removes their classes and memberships, but not students' progress.

## Who can read and write

Row level security is enabled on every table above.

| Table | Own rows | Teacher of the student | Guest | Client writes |
|---|---|---|---|---|
| `profiles` | read | read | none | none |
| `user_progress`, `mission_results`, `mission_attempts`, `quiz_attempts`, `reflections` | read | read | none | none |
| `user_achievements` | read | read | none | none |
| `achievements` | read all | | read all | none |
| `mission_catalog`, `lesson_catalog` | none | none | none | none |

| Table | Readable by |
|---|---|
| `schools` | Profiles assigned to that school |
| `classes` | Its teacher and its members |
| `class_codes` | Its teacher |
| `student_accounts` | Its class teacher, without the salt and hash |
| `class_members` | The member, and the class teacher |

Teacher access requires both owning the class and still having the `teacher` role. `viewer` and `admin` have no extra access.

## Functions

Signatures and errors are in [API_SPECIFICATION.md](API_SPECIFICATION.md#database-functions). The trigger `on_auth_user_created` calls `handle_new_user()`, which creates the profile with a random pseudonym.

## Migrations

Apply in file name order.

| File | Effect |
|---|---|
| `20261011000000_baseline.sql` | Base tables and signup trigger for an empty database; does nothing if `profiles` exists |
| `20261021000000_progress_achievements.sql` | Achievements, result key, first `complete_mission` |
| `20261022000000_leaderboard.sql` | `get_leaderboard` |
| `20261022000001_leaderboard_integrity.sql` | Removes direct progress writes |
| `20261023000000_mission_guards.sql` | Mission catalog, validation, cooldown |
| `20261223000000_child_privacy.sql` | Pseudonyms (**overwrites all usernames, irreversible**), account deletion, leaderboard closed |
| `20261224000000_roles_classes.sql` | Roles, schools, classes |
| `20261225000000_mission_attempts.sql` | Attempt history and replay. Apply **after** the matching app version is deployed |
| `20261226000000_quiz_reflection.sql` | Quiz answers, scores and reflections |
| `20261227000000_server_achievements.sql` | Server-granted achievements; removes client inserts. Apply **after** the matching app version is deployed |
| `20261228000000_student_accounts.sql` | Teacher-issued accounts with class code, number and PIN |
| `20261229000000_class_results.sql` | Per-student results for a class |
| `20261230000000_bigger_action_steps.sql` | Bigger effect per action. Apply **together with** the matching app version |
| `20261231000000_stage_b_level_one.sql` | Server replay for the level 1 game with rounds; shared completion recording. Additive |
| `20270101000000_stage_b_level_two.sql` | Server replay for level 2 in seasons; level 1 wins record trees. Additive |
| `20270102000000_reachable_lead_researcher.sql` | "Lead Researcher" asks for 650 points and is granted to players who have them |
| `20270103000000_app_feedback.sql` | `app_feedback` table and `submit_feedback`; no user id stored. Additive |
| `20270104000000_security_hardening.sql` | Closes `submit_attempt`, limits attempts, feedback and PIN guesses, revokes table write privileges |

The migrations and `supabase/schema.sql` produce the same database (`src/test/migrations.test.ts`). Projects set up before the baseline was added may lack three value checks (`level`, `current_level` and `research_points` minimums); the server functions validate these values anyway.

To check what a real project has:

```sql
select to_regprocedure('public.delete_my_account()') is not null as privacy,
       to_regclass('public.classes') is not null              as classes,
       to_regclass('public.mission_attempts') is not null     as attempts,
       to_regclass('public.quiz_attempts') is not null        as quizzes,
       to_regprocedure('public.claim_achievements()') is not null as achievements,
       to_regclass('public.student_accounts') is not null     as student_accounts,
       to_regprocedure('public.class_results(uuid)') is not null as class_results,
       to_regprocedure('public.submit_stage_b(uuid,text,text[],integer,text)') is not null as level_one,
       to_regprocedure('public.submit_stage_l2(uuid,text,text[],integer,text)') is not null as level_two,
       (select condition_value = 650 from public.achievements where id = 'lead-researcher') as lead_researcher;
```

## State of the live project

On 27 December 2026 the migrations were applied to the live project. A read-only check from outside then found every table present and closed to guests, and the public leaderboard refused. The owner reports trying, on the live site the same day, a teacher sign-in with a class, a student sign-in with class code and PIN, a won mission that saved, and a feedback message. The day before, the project held nothing after `20261023000000`, because migrations are applied by hand and nothing records which have run. After any new migration, run the query in [`supabase/README.md`](../supabase/README.md#check-what-a-project-has).

# Part 2: proposed (not built)

Names are suggestions. Nothing below exists.

| Table or change | Purpose |
|---|---|
| `assignments` | Mission given to a class, with an optional due date |
| Viewer functions | Aggregated counts with a minimum group size |

Recommended: keep lesson objectives and questions as versioned content in the repository, as missions are today, and store only answers in the database. Revisit if teachers need to edit content.
