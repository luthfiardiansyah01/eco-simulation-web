# Current architecture

> Mission game sections updated against commit `befaf37`, home page and guide sections against `98521e3`, and motion sections against `59b9615`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. This document describes only what exists. Plans are in [TARGET_ARCHITECTURE.md](TARGET_ARCHITECTURE.md). Feedback, security and test figures updated at `b212836`, 26 December 2026. Live database status updated at `5b0fb06`, 27 December 2026. Front pages and flood region updated at `2d1b6db`, 27 December 2026.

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
| `/` | One main choice, flood monitor, roles for guests, other modes | Public |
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

## Mission games

Both missions are played in two rounds: inspect places on the map, choose actions with limited money, then see what happens.

| Part | Level 1 (river) | Level 2 (forest) |
|---|---|---|
| Rules | `src/lib/gameplay/stage-b.ts` | `src/lib/gameplay/stage-l2.ts` |
| Screen | `src/components/game/RiverRoundsGame.tsx` | `src/components/game/ForestSeasonsGame.tsx` |

`src/components/game/useRoundsSave.ts` saves the result and `src/components/game/IsometricMap.tsx` draws the map. Mission definitions are in `src/data/regions.ts`, where `game` picks the screen; Indonesian mission text is in `src/lib/i18n-content.ts`.

| | Level 1 | Level 2 |
|---|---|---|
| Goal after two rounds | Water quality 80 or more | Habitat 80 or more |
| A round ends with | Rain | The season changing |
| Hidden information | None | Which of three blocks is logged (`blockForAttempt`, from the attempt id) |
| Server function | `submit_stage_b` | `submit_stage_l2` |

The rules are pure functions, and `replay_stage_b` and `replay_stage_l2` repeat them in SQL; `src/test/stage-b-server.test.ts` and `stage-l2-server.test.ts` fail when they differ. Only the coins depend on difficulty. After each round the game explains what caused what, and a lost game names what is still unsolved.

The step-by-step engine these replaced has no screen any more. Its rules (`actions.ts`, `difficulty.ts`, `objectives.ts` in `src/lib/gameplay/`) remain so tests can check that the database still judges older app versions the same way.

### Leaving a game

`src/components/game/useExitGuard.tsx` asks before something is lost: an unfinished game, or a win that failed to save. It covers the links that leave the game (through `onNavigate`), `Coba lagi` after a failed save, closing or reloading (`beforeunload`), and the back button. The back button cannot be cancelled, so while there is something to lose the hook keeps one extra history entry on top of the page. Nothing is asked while a save is still running, or of guests after a win. The Android back button is not yet tried on a device.

## Quiz and reflection

Content is in `src/data/lessons.ts`: one objective, three questions with explanations, and a reflection prompt per mission, in Indonesian and English. The objective appears on the briefing page and the result screen of a won mission links to `/learn`. The UI is `src/components/learning/LessonActivity.tsx`. Guests are scored in the browser and nothing is stored. For signed-in users `submit_quiz` scores on the server against `lesson_catalog`.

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
  participant G as Game screen
  participant S as submit_stage_b / submit_stage_l2
  participant R as record_mission_completion
  G->>G: record the plan
  G->>S: actions, difficulty, duration, reason
  S->>S: replay the plan by the same rules
  alt mission won
    S->>R: progress and points
  end
  S-->>G: outcome and progress
```

- Completed, failed and abandoned runs of signed-in users are stored. Guests are not recorded.
- The app then calls `claim_achievements`, which grants achievements from server data (`src/lib/supabase/achievements.ts`).
- A win records trees planted (50 for level 1, 100 for level 2) for the tree achievements.
- `submit_attempt` is closed to clients; `replay_mission` stays for its tests.

## Home page and guides

- `src/app/page.tsx`: "Mulai Bermain" goes to the first mission; a signed-in player who has finished a mission gets "Lanjutkan" (`src/lib/gameplay/continue.ts`).
- `src/components/home/use-online.ts`: the Online/Offline badge combines `navigator.onLine` with a request to the server.
- First-visit guides on `/` and `/flood` use driver.js through `src/components/ui/use-guided-tour.ts`; "seen" is kept in `localStorage` (`src/lib/tour-seen.ts`).

## Motion

- **Setting:** `src/lib/motion.ts` combines the device preference with the in-app switch, stored as `ecosim_reduce_motion` and applied to `<html data-motion>` before paint.
- **Pages:** `src/components/layout/PageTransition.tsx` uses React `ViewTransition`. `SoundLink` picks the direction from `src/lib/nav-direction.ts`; browser and Android back carry no direction and fade.
- **Shared element:** a mission card grows into its briefing. The briefing link is prefetched; the mission list is deliberately not, so progress cannot look stale.
- **Map:** `IsometricMap` draws the river surge (`src/lib/gameplay/river-surge.ts`) and planted trees (`src/lib/gameplay/grove.ts`). `RainOverlay` and `Celebration` are CSS.
- **Home page:** `src/lib/press-effect.ts` adds a ripple to the nearest `data-press` element on pointer down, without delaying the tap. The squish, entrance and drifting background are CSS.
- **Elsewhere:** counting numbers (`src/components/game/use-rolling-number.ts`) and CSS in `src/app/globals.css` for results, quiz and flood monitor.

## Preferences, language and audio

`PreferencesProvider` keeps theme, language, notifications and the motion setting in `localStorage`, and mirrors the language into a cookie so server pages can use it. English strings are keyed by the Indonesian source text. Sound is synthesised in `src/lib/audio/sound-engine.ts`.

## Mobile and offline

- **PWA:** `public/manifest.json` and `public/sw.js`. Pages are network first; offline shows `public/offline.html`. There is no offline play.
- **APK without internet:** the Android app loads the site from the server, so it cannot open without a connection. A friendly offline screen in the APK (`server.errorPath`) was deferred by the owner on 25 December 2026. Behaviour of the APK without internet on a device is **Unknown**.
- **Android:** `capacitor.config.ts` sets `server.url`, so the app is a WebView of the deployed site. `MainActivity.java` adds a JavaScript bridge for screen orientation. minSdk 24, target 36, version 1.2.
- **Orientation:** the screens are designed to be held upright, and pages outside gameplay ask for portrait (`src/components/layout/OrientationGuard.tsx`).

## Testing and delivery

| Kind | Where |
|---|---|
| Unit and component | `src/test/` |
| Database rules on an embedded Postgres | `src/test/rls.test.ts`, `src/test/attempts.test.ts`, `src/test/migrations.test.ts` |
| End to end, with a mocked Supabase | `e2e/` |

At `5b0fb06`, 338 unit tests and 84 end-to-end tests passed, and the GitHub workflow succeeded on `main`. The tests use an embedded Postgres and a mocked Supabase, so they cannot tell whether the live database is migrated. `.github/workflows/e2e.yml` runs tests, type check, lint, build and end-to-end tests. Hosting is designed for Vercel (`README.md`); database migrations are applied by hand.

## Feedback, security headers and errors

- **Feedback:** `/feedback` and a popup after the first win on a device (`src/components/feedback/`, `src/lib/feedback-asked.ts`). The popup waits four seconds, and does not open offline or while a win is unsaved. It calls `submit_feedback`.
- **Response headers** (`next.config.ts`): no framing, no content type sniffing, a referrer policy and no camera, microphone or location. There is no `script-src` policy yet.
- **Wrong address:** `src/app/not-found.tsx`, in the chosen language, with a link home.

## Flood monitor region and front pages

- **Region:** Greater Bandung. The posts are Majalaya, Sapan and Dayeuhkolot on the Citarum (`src/lib/flood/config.ts`, `live/payload.ts`, `rain/weather.ts`). A provider payload identifies them as `majalaya`, `sapan` and `dayeuhkolot`. Thresholds and travel times are demo values, not checked against this river, and the coordinates are approximate.
- **Cikapundung stakeholders:** `src/components/flood/Stakeholders.tsx` lists public bodies and community groups around Dago on `/flood`, marked as not being partners. The entries come from public web sources and have not been confirmed with the groups.
- **Front pages:** guests get a link to email sign-up (`/login?signup=1`); `src/components/ui/RiverScene.tsx` and `RoleCharacter.tsx` draw the illustration and the role characters.
- **Region cards:** `/region` shows each picture at its own 3:2 shape, with the region, locked, current and completed labels below it.

At `c60f7e2`, the GitHub workflow succeeded on `main`. The branch for #56 passed 338 unit tests and 85 end-to-end tests.
