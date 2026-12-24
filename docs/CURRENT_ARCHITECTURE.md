# Current architecture

> Verified against commit `2771a34` on `main`, 23 December 2026. This document describes only what exists. Plans are in [TARGET_ARCHITECTURE.md](TARGET_ARCHITECTURE.md).

## System view

```mermaid
flowchart LR
  subgraph Client
    B[Browser or PWA]
    A[Android WebView shell]
  end
  subgraph Next["Next.js application"]
    P[Pages]
    X[proxy.ts: session refresh]
    R[Flood route handlers]
  end
  subgraph Supabase
    Au[Auth]
    DB[(Postgres with RLS and functions)]
  end
  F[Official water level provider]
  W[WeatherAPI.com]
  A --> P
  B --> P
  B --> Au
  B --> DB
  P --> DB
  X --> Au
  B --> R
  R --> F
  R --> W
```

The browser talks to Supabase directly with the public anon key. Row level security and database functions are therefore the security boundary, not the Next.js server.

## Routes

| Route | Purpose | Access |
|---|---|---|
| `/` | Menu | Public |
| `/region`, `/mission/[regionId]` | Choose region and level | Public |
| `/briefing/[regionId]/[level]` | Story, objectives, difficulty | Public |
| `/play/[regionId]/[level]` | Gameplay | Public |
| `/learn/[regionId]/[level]` | Quiz and reflection | Public |
| `/flood` | Flood monitor | Public |
| `/leaderboard` | Notice that the public ranking is closed | Public |
| `/profile`, `/settings`, `/privacy` | Achievements, device preferences, policy | Public |
| `/login`, `/forgot-password`, `/reset-password`, `/auth/recovery` | Account flows | `/reset-password` needs a session |
| `/auth/callback`, `/auth/confirm` | Server-side auth redirects | Public |
| `/teacher` | Classes and student accounts | `teacher` role |
| `/teacher/class/[classId]` | Class results and CSV export | `teacher` role, own class |
| `/student-login` | Sign in with class code, number and PIN | Public |
| `/api/flood/live`, `/api/flood/rain` | Data relays | Public |
| `/api/student/login`, `/api/teacher/students` | Student accounts | See [API_SPECIFICATION.md](API_SPECIFICATION.md) |

Teachers reach `/teacher` from a link next to their name on the home page. Level order is not enforced on `/play`: the page can be opened directly, and the database refuses to save a level whose predecessor is incomplete.

## Mission simulation engine

| Part | File | Role |
|---|---|---|
| Actions and costs | `src/lib/gameplay/actions.ts` | Eight actions; `applyAction` is a pure function |
| Objectives | `src/lib/gameplay/objectives.ts` | Completion, progress, stuck detection |
| Difficulty | `src/lib/gameplay/difficulty.ts` | Starting state for easy, normal, hard |
| Hotspots | `src/lib/gameplay/hotspots.ts` | Six problem markers derived from the state |
| Attempt tracking | `src/lib/gameplay/session.ts` | Records the actions of one run |
| Screen | `src/app/play/[regionId]/[level]/GameplayClient.tsx` | State, UI, saving, orientation |
| Map | `src/components/game/IsometricMap.tsx` | Canvas 2D rendering and pointer input |

The engine is deterministic: the same mission, difficulty and action list give the same result. `clean_waste`, `plant_tree`, `build_filter` and `deploy_drone` change the environment. `scan_water` spends energy and reports a value. `open_map`, `analyze_area` and `return_base` only write a log line.

The rules live in code, not in a configurable format. Mission definitions are in `src/data/regions.ts`; Indonesian mission text is in `src/lib/i18n-content.ts`.

## Quiz and reflection

Content is in `src/data/lessons.ts`: one objective, three questions with explanations, and a reflection prompt per mission, in Indonesian and English. The objective appears on the briefing page and the completion dialog links to `/learn`. The UI is `src/components/learning/LessonActivity.tsx`. Guests are scored in the browser and nothing is stored. For signed-in users `submit_quiz` scores on the server against `lesson_catalog`.

## Flood simulation

Separate from the mission engine, in `src/lib/flood/`.

- `simulator.ts`: deterministic rain-to-water-level response for three posts, with time lags.
- `forecast.ts`: a simple lag model. `alerts.ts`: four alert levels.
- `types.ts`: the `SensorSource` interface, implemented by `simulated-source.ts` and `live/live-source.ts`.
- All numbers in `config.ts` are labelled demo values.
- `rain/`: WeatherAPI parsing and polling.

It shares no progress, points or assessment with the missions.

## Authentication and authorisation

- Supabase email and password, with email confirmation and a 6-digit or link recovery.
- `src/proxy.ts` refreshes the session with `getClaims()`; it protects no route.
- `src/lib/auth/roles.ts`: `requireRole()` reads `profiles.role` in the page. Guests are redirected to `/login`, other roles get a 404.
- A new account gets a `Peneliti-xxxxxxxx` pseudonym through a database trigger.
- Signed-in users can delete their account from Settings (`src/components/auth/DeleteAccount.tsx`).

## Saving a mission

```mermaid
sequenceDiagram
  participant G as GameplayClient
  participant S as submit_attempt
  participant C as complete_mission
  G->>G: record each action
  G->>S: actions, difficulty, duration, reason
  S->>S: replay_mission derives the final state
  alt objectives met
    S->>C: derived metrics
    C-->>S: updated progress
  end
  S-->>G: outcome and progress
```

- Completed, failed and abandoned runs of signed-in users are stored. Guests are not recorded.
- If `submit_attempt` does not exist yet, the app falls back to `complete_mission` (`src/lib/supabase/progress.ts`).
- The app then calls `claim_achievements`, which grants achievements from server data (`src/lib/supabase/achievements.ts`). Before that migration it falls back to evaluating them in the browser.
- After each action the game shows what changed and why (`src/lib/gameplay/effects.ts`).

## Preferences, language and audio

`PreferencesProvider` keeps theme, language and notifications in `localStorage`, and mirrors the language into a cookie so server pages can use it. English strings are keyed by the Indonesian source text. Sound is synthesised in `src/lib/audio/sound-engine.ts`.

## Mobile and offline

- **PWA:** `public/manifest.json` and `public/sw.js`. Pages are network first; offline shows `public/offline.html`. There is no offline play.
- **Android:** `capacitor.config.ts` sets `server.url`, so the app is a WebView of the deployed site. `MainActivity.java` adds a JavaScript bridge for screen orientation. minSdk 24, target 36, version 1.2.
- **Orientation:** gameplay works upright and sideways (`GameplayClient.tsx`): upright, status sits above the map and actions form two rows; sideways, status is a side column. Other pages ask for portrait. The Android bridge follows the phone during gameplay only in an app built from the current `MainActivity.java`; older builds stay upright.

## Testing and delivery

| Kind | Where |
|---|---|
| Unit and component | `src/test/` |
| Database rules on an embedded Postgres | `src/test/rls.test.ts`, `src/test/attempts.test.ts`, `src/test/migrations.test.ts` |
| End to end, with a mocked Supabase | `e2e/` |

At this commit 211 unit tests pass, and 42 end-to-end tests and the production build passed on the same code. `.github/workflows/e2e.yml` runs tests, type check, lint, build and end-to-end tests. Hosting is designed for Vercel (`README.md`); database migrations are applied by hand.
