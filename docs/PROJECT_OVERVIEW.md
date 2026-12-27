# VRASS: project overview

> Mission game sections updated against commit `befaf37`, home page and guide sections against `98521e3`, and motion sections against `59b9615`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. Status updated at `b212836`, 26 December 2026. Live database status updated at `5b0fb06`, 27 December 2026. Front pages and flood region updated at `2d1b6db`, 27 December 2026.

VRASS (Virtual River Awareness Simulation System) is an **Environmental Learning & Simulation Platform**. Students restore river ecosystems through adventure missions and simulations. The primary users are students aged 11–16.

## Status labels

Used in every document in `docs/`.

| Label | Meaning |
|---|---|
| **Implemented** | Code exists in the repository |
| **Partial** | Code exists but does not yet do the whole job |
| **Proposed** | Not built. A design intention only |
| **Unknown** | Could not be verified from the repository |

## Document map

| Document | Answers |
|---|---|
| [CURRENT_ARCHITECTURE.md](CURRENT_ARCHITECTURE.md) | How does it work today? |
| [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) | What is wrong or missing? |
| [TARGET_ARCHITECTURE.md](TARGET_ARCHITECTURE.md) | Where is it going? |
| [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | What data is stored and who can read it? |
| [API_SPECIFICATION.md](API_SPECIFICATION.md) | Which endpoints and database functions exist? |
| [MVP_SCOPE.md](MVP_SCOPE.md) | What is in the first release? |
| [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) | In what order? |

## Users and roles

| Audience | Database role | Status |
|---|---|---|
| Student (11–16) | `student` (default) | **Partial**: can play and take the quiz; no class screens |
| Teacher | `teacher` | **Partial**: classes, student accounts, results and export; no assignments |
| Community and government (read-only) | `viewer` | **Proposed**: the role value exists but grants nothing and has no screen |
| Administrator | `admin` | **Proposed**: the role value exists but grants nothing |
| Guest (no account) | none | **Implemented**: can play; nothing is saved |

Roles are defined in `supabase/migrations/20261224000000_roles_classes.sql`.

## What works today

| Area | Status | Notes |
|---|---|---|
| Adventure missions | **Partial** | Two missions, both in West Java (`src/data/regions.ts`). Central and East Java are shown as coming soon |
| Ecosystem simulation | **Implemented** | Two-round games on an isometric Canvas map: choose places and actions with limited coins, then see the effect. Three difficulty levels |
| Flood simulation | **Implemented** | Three scripted scenarios with demo values at `/flood` |
| Official flood data and rainfall | **Partial** | Relays exist; they need server keys. Outside the MVP |
| Accounts | **Implemented** | Email and password, recovery, random pseudonym, account deletion |
| Progress and attempt history | **Implemented** | Server replays the plan to verify a completed mission |
| Gamification | **Partial** | Research points and seven server-granted achievements |
| Environmental learning and assessment | **Partial** | Cause and effect after each round; objective, three-question quiz and reflection per mission; content is a draft without teacher review |
| Classes | **Partial** | Student accounts, per-student results and CSV export; no assignments |
| Home page and guides | **Implemented** | One main choice, roles for guests, and skippable first-visit guides on `/` and `/flood` |
| Motion | **Implemented** | Home page buttons, page transitions, game effects, quiz, profile and flood monitor, with a setting to turn them off; the owner checked it on a phone on 25 December 2026 and reported no problem |
| Tester feedback | **Partial** | Built (#43, #44); the owner sent a message on the live site |
| Security | **Partial** | Audit of 26 December 2026 and its fixes (#45); open items in [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) |
| Flood monitor region | **Partial** | Greater Bandung: Majalaya, Sapan and Dayeuhkolot on the Citarum. Demo thresholds; no official data. An unconfirmed list of Cikapundung stakeholders is shown as information |
| Languages | **Implemented** | Indonesian (default) and English (`src/lib/i18n.ts`) |
| Installable app | **Partial** | PWA, plus an Android shell that loads the deployed website |

**Database:** On 27 December 2026 the migrations were applied to the live project. A read-only check from outside then found every table present and closed to guests, and the public leaderboard refused. The owner reports trying, on the live site the same day, a teacher sign-in with a class, a student sign-in with class code and PIN, a won mission that saved, and a feedback message.

**Unknown:** behaviour across Android devices (the owner checked one phone on 25 December 2026; the model and the screens covered were not recorded).

## Technology stack

| Layer | Technology (`package.json`) |
|---|---|
| Web app | Next.js 16.4.6 (App Router, Turbopack), React 19.3, TypeScript 5 |
| Styling and motion | Tailwind CSS 4, CSS animation, React `ViewTransition`; framer-motion for the achievement toast |
| Graphics and audio | HTML Canvas 2D and Web Audio, both hand written |
| Backend | Supabase (Auth, Postgres, row level security, database functions), two Next.js route handlers |
| Mobile | Capacitor 8, Android only |
| Tests | Vitest, Testing Library, PGlite, Playwright |
| CI | GitHub Actions |

`phaser` is listed as a dependency but no source file imports it.

## Repository map

```text
src/app/          Pages and route handlers
src/components/   UI grouped by area (game, flood, auth, layout, settings, ...)
src/lib/gameplay/ Mission rules (pure functions) and attempt tracking
src/lib/flood/    Flood simulator, forecast, alerts, data relays
src/lib/supabase/ Database clients and adapters
src/lib/auth/     Server-side role check
src/data/         Regions and missions
src/test/         Unit, component and database tests
e2e/              Playwright tests and Supabase mocks
supabase/         schema.sql, migrations, setup notes
android/          Capacitor Android project
public/           Icons, images, manifest, service worker
```

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
```

Copy `.env.example` to `.env.local`. Supabase values are needed for accounts; without them guest play works.

| Variable | Needed for |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Accounts and saved data |
| `FLOOD_LIVE_URL`, `FLOOD_LIVE_TOKEN` | Official flood data (server only) |
| `WEATHERAPI_KEY` | Rainfall panel (server only) |
| `SUPABASE_SERVICE_ROLE_KEY` | Creating and signing in student accounts (server only) |

To set up a database, run `supabase/schema.sql` on a fresh project, or apply the migrations. See `supabase/README.md`.

## Checks

```bash
npm test                 # unit, component and database tests
npx tsc --noEmit
npm run lint
npm run build
npm run test:e2e         # first run: npx playwright install chromium
```

Working rules are in `AGENTS.md`: never push to `main`, never commit secrets, and show missing flood data as unavailable, never as safe.
