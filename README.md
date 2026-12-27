# EcoSim — River Ecosystem Simulation

EcoSim is a browser-based environmental simulation game built with Next.js. Students restore a river and a forest in West Java through two missions, earn research points and achievements, and answer a short quiz. Central and East Java are shown as coming soon.

The app works as a guest, and signing in with Supabase adds persistent progress, and achievement tracking. Gameplay is online-only: missions and progress require a network connection. The app is also installable as a PWA and ships with an Android shell via Capacitor; offline mode is a fallback screen, not an offline game.

## Tech stack

- **Next.js 16.4** — App Router, Turbopack, React 19
- **TypeScript**
- **Tailwind CSS 4**
- **HTML Canvas 2D** — isometric mission map, hand written
- **Supabase** — authentication, Postgres, RLS, and mission progress RPC
- **React `ViewTransition` and CSS** — page transitions and game motion
- **Framer Motion** — achievement toast
- **Web Audio API** — synthesized UI/gameplay effects and nature ambience
- **Capacitor 8** — Android wrapper
- **Native service worker** — offline fallback and static-asset caching

## Requirements

- Node.js **20.9 or newer**
- npm
- A Supabase project (only needed for sign-in and saved progress)

## Getting started

```bash
npm install
```

Create `.env.local` from the example:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Fill in the Supabase values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Then start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> Guest play is supported. Supabase is only required for sign-in, saved progress, and achievements.

## Home page and first-visit guides

The home page offers one main choice, "Mulai Bermain" (or "Lanjutkan" for a
signed-in player who has finished a mission), then the flood monitor. Guests also
pick who they are: student, teacher or resident. Other modes sit behind "Lihat
semua mode". A badge shows whether the server can be reached.

Two guides use [driver.js](https://driverjs.com). Each shows once, can be skipped
and can be replayed:

| Page | Replay button | Remembered in `localStorage` as |
|---|---|---|
| `/` | "Tutorial" | `ecosim_onboarding_done` |
| `/flood`, simulation mode | "Ulangi panduan" | `vrass_flood_tour_seen` |

Steps are in `src/lib/home-tour.ts` and `src/lib/flood/tour.ts`; the shared
behaviour is in `src/components/ui/use-guided-tour.ts`. An element is pointed at
through its `data-tour` attribute, and a step whose element is not on the page
is left out.

Guests also see "Daftar pakai email untuk menyimpan progres", which opens the sign-up form
(`/login?signup=1`), with a note that under-18s need permission. The home and sign-in pages
carry an original river illustration (`RiverScene`), and the role cards have drawn
characters (`RoleCharacter`).

## Flood monitor

`/flood` follows the Citarum in Greater Bandung: Majalaya (upstream), Sapan (midstream)
and Dayeuhkolot (downstream). Simulation mode is for learning; its thresholds and travel
times are demo numbers, not measurements or official values. Official-data mode is not
connected: it needs permission from BBWS Citarum and `FLOOD_LIVE_URL`. The rain panel
uses WeatherAPI at approximate coordinates for the three posts.

A collapsed list at the bottom of the page names the public bodies and community groups
around the Cikapundung in Dago, which flows into the Citarum. They are not partners of
VRASS; the entries come from public web sources and have not been confirmed.

## Motion

| Where | What moves |
|---|---|
| Home page | Buttons give under the finger, ripple from the touch and wiggle their icon; they arrive in turn over a slowly drifting background |
| Between pages | Slide forward or back by depth, otherwise a fade; a mission card grows into its briefing |
| Level 1 | Rain, the river rising, trash drifting while it is in the river, muddy water while the bank erodes |
| Both missions | Planted trees grow, numbers count, a win drops leaves once, a loss marks what is left |
| Quiz and profile | Results and earned badges arrive one by one |
| Flood monitor | Water gauges and the newest chart points follow the readings; a new level fades in once |

"Kurangi animasi" in Settings, or the device's reduce-motion setting, turns these
off. The flood monitor has no flashing or repeating animation, and
`e2e/motion.spec.ts` checks that. Browsers without view transitions change pages
at once. Drawn tree sizes show progress in the game, not real growth rates.

## Supabase setup

The database schema, migrations, RLS policies, achievements seed data, mission verification functions, and leaderboard RPC live in [`supabase/`](./supabase).

Follow [`supabase/README.md`](./supabase/README.md) for the full setup. At a minimum:

1. Apply `supabase/schema.sql` to a fresh project, or run the migrations in `supabase/migrations/` in filename order.
2. Set **Authentication → URL Configuration**:
   - **Site URL:** your production origin
   - **Redirect URLs:** `/auth/callback`, `/auth/confirm`, and `/auth/recovery` for production and local development
3. Update the **Confirm signup** and **Reset Password** email templates. The confirmation template uses `/auth/confirm` with `{{ .TokenHash }}`; the recovery template adds `{{ .Token }}` for the 6-digit code and links to `/auth/recovery`. Both templates are documented in `supabase/README.md`.

## Authentication flow

- `/login` — sign up, sign in, and resend confirmation email
- `/forgot-password` — requests a 6-digit recovery code by email and verifies it
- `/reset-password` — sets a new password for a verified recovery session
- `/auth/recovery` — processes recovery links (`token_hash`, PKCE `code`, or fragment tokens) and redirects to `/reset-password`
- `/auth/callback` — exchanges OAuth/PKCE codes for a session
- `/auth/confirm` — verifies email confirmation links
- `src/proxy.ts` — refreshes the Supabase session on navigation using `getClaims()` and keeps guest pages available if Supabase is unreachable

Email confirmation and password recovery require working email delivery. Configure **custom SMTP** in Supabase before editing the templates; the default template cannot be customized until SMTP is set up. The required **Confirm signup** and **Reset Password** templates are documented in [`supabase/README.md`](./supabase/README.md).

## Feedback from testers

After the first mission won on a device, a short form opens as a popup, four seconds after
the result. It is also at `/feedback`, linked from the home page and the result screens.
It asks who is answering, whether the app was easy and fun, and for an optional comment.
No name or account is stored; only the project owner can read it (`supabase/README.md`).

## Sound effects and ambience

The app uses a small Web Audio synth instead of bundled audio files. UI clicks, navigation, mission actions, errors, objective feedback, mission completion, and achievements are generated at runtime, so they add no audio cache weight. Gameplay also gets a procedural nature ambience: a soft pad, river, wind, and occasional bird calls.

- `src/lib/audio/sound-engine.ts` generates tones, filtered noise, and the gameplay ambience.
- `src/components/audio/SoundProvider.tsx` unlocks audio on the first user gesture and persists the mute preference in `localStorage`.
- `src/components/audio/SoundToggle.tsx` adds a mute button to the top-right of every page; gameplay has its own toggle in the top bar.

No third-party samples or copyrighted recordings are used; the ambience is synthesized entirely with oscillators, noise buffers, and filters. Sound starts only after the first click or keypress, as required by browser autoplay policies. The preference is stored under `ecosim_sound_muted`.

## Missions

Both missions are played in two rounds: tap a place on the map, read the clue, choose an action with limited coins, then see what it caused. The result screen lists the plan and a question to discuss. The numbers are game balance, not measurements, and no teacher has reviewed the content yet.

| | Level 1: river cleanup | Level 2: forest wildlife |
|---|---|---|
| Page | `/play/west-java/1` | `/play/west-java/2` (saving needs level 1) |
| Goal after two rounds | Water quality at least 80 | Wildlife habitat at least 80 |
| Rounds | Plan, then rain | Plan, then the season ends |
| Actions (coins) | Collect rubbish (2), educate residents (2), treat wastewater (3), plant trees (2), aerator (2) | Fly the drone (1), patrol one block (2), help residents find other work (3), plant native trees (3) or fast-growing trees (2) |
| What it teaches | Rubbish returns without education; young trees cannot hold the bank; an aerator helps only briefly | Find the logged block first; unguarded seedlings are cut; fast-growing trees do not bring wildlife back |

### Leaving a game

A game asks before something would be lost, whether the player uses a link, the back button, or closes or reloads the page.

| Situation | Question |
|---|---|
| Actions taken, game not finished | **Keluar dari permainan?** (the player would start over) |
| Won, but saving failed | **Kemenangan belum tersimpan** (also asked by **Coba lagi**) |

Nothing is asked before the first action, after a result that is saved or lost, or of guests after a win. Closing or reloading shows the browser's own warning, which some phones do not display.

In level 2 one of three forest blocks is logged, chosen anew for each game. Rules: `src/lib/gameplay/stage-b.ts` and `src/lib/gameplay/stage-l2.ts`.

## Difficulty

The mission briefing offers **Easy**, **Normal**, and **Hard**. Difficulty changes only the coins; goals and rewards stay the same. The choice travels in the `difficulty` query parameter.

| Coins per round | Easy | Normal | Hard |
|---|---|---|---|
| Level 1 | 6, 6 | 5, 5 | 4, 5 |
| Level 2 | 9, 6 | 8, 6 | 6, 5 |

## Settings

`/settings` provides local, per-device preferences:

- **Appearance:** dark or light theme; defaults to dark and applies across the app. An inline boot script applies the saved theme before paint to avoid a flash. The isometric gameplay map keeps its dark game palette.
- **Volume:** controls sound effects and gameplay ambience.
- **Language:** Bahasa Indonesia or English; the Settings page updates immediately and `document.lang` follows the selection.
- **Notifications:** enables or disables in-app achievement notifications.

Preferences are stored in `localStorage` under `ecosim_volume`, `ecosim_theme`, `ecosim_language`, `ecosim_notifications`, and `ecosim_reduce_motion`. "Kurangi animasi" (and the device's reduce-motion setting) turns off the rain, map particles and transitions. The Settings page is reachable from the home footer and the PWA app shortcut.

## Accounts and leaderboard

Accounts get a random pseudonym, never a name taken from the email address. Signed-in users can delete their account and all related data on the Settings page.

The ranking is computed by the `get_leaderboard(p_limit)` RPC in `supabase/migrations/20261022000000_leaderboard.sql`. The function uses `security definer` and only returns a username plus aggregate counts. Direct writes to `user_progress` and `mission_results` are revoked; progress is written only by server-side database functions. The global public ranking is closed to protect students: `/leaderboard` shows a notice, and client access to the RPC is revoked by `supabase/migrations/20261223000000_child_privacy.sql`. The board component is kept in `src/components/leaderboard/` for a class ranking.

The app never sends final numbers. It sends the player's plan, and `submit_stage_b` (level 1) or `submit_stage_l2` (level 2) replays it by the same rules and decides whether the mission was won. Research points come from the server-side `mission_catalog`, and first-time completions have a 30-second cooldown. Won, lost, and abandoned games of signed-in users are recorded as attempts. `submit_attempt` and `complete_mission`, used by older app versions, are closed to clients.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server with Turbopack |
| `npm run build` | Create an optimized production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Vitest unit and component suite |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:coverage` | Run Vitest with V8 coverage |
| `npm run test:all` | Run unit tests, then the Playwright suite |
| `npm run test:e2e` | Run the Playwright end-to-end suite |
| `npm run test:e2e:ui` | Run Playwright in interactive UI mode |
| `npm run test:e2e:report` | Open the last HTML test report |

## Unit and component tests

Vitest and Testing Library cover the gameplay and application layers without requiring a
real Supabase project:

- the rules of both missions, and that the database replays them the same way,
- the rules older app versions use, and static mission/region data,
- database functions and row level security on an embedded Postgres,
- safe post-auth redirects,
- Supabase adapters for progress, leaderboard, achievements, and server progress,
- auth callback/confirm route handlers, login, sign-up, forgot-password,
  reset-password, and recovery-link handling,
- preferences and sound providers, achievement toasts, auth button, error fallback,
  the sound toggle, and the steps of both first-visit guides.

```bash
npm test
npm run test:coverage
```

Tests live in `src/test/`. `vitest.config.mts` uses jsdom and `src/test/setup.tsx`, which
provides Testing Library cleanup and mocks for Next.js navigation, framer-motion, and the
Web Audio engine. Coverage is intentionally reported by file and branch; a handful of
framework and browser-only integration paths are exercised by Playwright instead.

## E2E tests

Playwright covers the critical user journeys:

- the home page at 360 px (guest, signed in, offline) and both first-visit guides,
- public navigation across home, regions, missions, briefing, gameplay, privacy, auth,
  leaderboard, profile, and settings,
- winning and losing both missions, saving the plan, and retry after a rate limit,
- the questions asked before an unfinished or unsaved game is left,
- difficulty selection and its effect on the coins and gameplay URLs,
- the closed public leaderboard,
- profile achievement progress, ranks, guest state, and empty catalogs,
- settings persistence for theme, language, volume, mute, and notifications,
- login, sign-up confirmation, forgot-password, recovery links, and auth redirect errors,
- 404 handling and defensive error states.

The suite starts a dedicated Next.js dev server on port `3100` and a local Supabase mock
HTTP server on `http://127.0.0.1:54329`. Browser API calls are intercepted with Playwright
fixtures, while server-rendered pages use the HTTP mock, so the suite never touches the
real project or needs test credentials.

```bash
npx playwright install chromium
npm run test:e2e
```

On Windows, use `npx playwright install chromium` once before the first run. Set
`CI=true` to enable retries and the GitHub reporter. The workflow in
[`.github/workflows/e2e.yml`](./.github/workflows/e2e.yml) runs the same suite on pushes
and pull requests. The real database validation and cooldown behavior are covered
by the unit tests on an embedded Postgres; see [`supabase/README.md`](./supabase/README.md).

## PWA and network behavior

Gameplay is intentionally online-only. The PWA makes the app installable and gives offline users a useful fallback screen, but it does not cache mission pages or run the game offline.

The PWA setup is intentionally framework-native so it works with Next.js 16's default Turbopack build:

- `public/manifest.json` defines the app name, icons, shortcuts, and install metadata.
- `src/components/pwa/ServiceWorkerRegistration.tsx` registers `/sw.js` in production and unregisters existing workers in development to avoid stale caches while editing.
- `public/sw.js` handles runtime caching:
  - **Navigation:** network-first, with `/offline.html` as the offline fallback.
  - **Hashed Next.js assets, icons, and images:** stale-while-revalidate.
  - **Auth routes and cross-origin Supabase requests:** not intercepted.
  - **Mission pages and mission state:** never cached; they require the network.

To test the installed experience:

```bash
npm run build
npm start
```

Then open the app in Chrome and check **DevTools → Application → Manifest** and **Service Workers**. Use **Application → Storage → Clear site data** after changing the service worker, or bump `CACHE_NAME` in `public/sw.js` so old caches are removed on activation.

On iOS, install from Safari's **Share → Add to Home Screen**; iOS does not show the Chromium-style install prompt.

`next-pwa` 5.x is not used. It is webpack-only, relies on injecting registration into a legacy `main.js` entry, and is not compatible with the App Router/Turbopack setup used here. Forcing a webpack build also breaks the current Tailwind 4 Turbopack loader. The native service worker keeps the build pipeline intact.

## Project structure

```text
src/
  app/                 App Router pages and route handlers
    (auth)/login/      Server login page + client form
    auth/              OAuth callback and email confirmation routes
    region/            Region selection
    mission/           Mission list
    briefing/          Story, goal, and difficulty
    play/              Mission games
    learn/             Quiz and reflection
    profile/           Achievements and profile
    leaderboard/       Closed public ranking (notice only)
    settings/          Appearance, audio, language, and notification preferences
  components/          Layout, gameplay, audio, UI, and PWA components
  data/                Regions, missions, and level definitions
  lib/                 Supabase clients, progress, gameplay, audio, and helpers
  proxy.ts             Next.js 16 session-refresh proxy
  test/                Vitest unit/component tests and shared setup
e2e/                   Playwright page/flow tests, mocks, and helpers
vitest.config.mts      Vitest jsdom and coverage configuration
playwright.config.ts   E2E web servers and browser configuration
public/
  icons/               PWA icons (72–512 px)
  images/              Region and mission artwork
  manifest.json        Web app manifest
  sw.js                Service worker
  offline.html         Static offline fallback
supabase/              Schema, migrations, and setup notes
```

## Deployment

The project is designed for Vercel:

1. Import the repository into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the project's environment variables for Production (and Preview if used).
3. Redeploy after changing environment variables or auth redirect settings.
4. Add the production `/auth/callback`, `/auth/confirm`, and `/auth/recovery` URLs to Supabase's **Redirect URLs**.

Do not expose the Supabase service-role key in any `NEXT_PUBLIC_*` variable.

## Android / Capacitor

The Android shell is configured in `capacitor.config.ts` and loads the deployed web app through `server.url`. Update that URL to your deployment origin before syncing. See the Capacitor Android documentation for opening the project in Android Studio.

## Troubleshooting

- **Not signed in after email confirmation:** confirm the email template points to `/auth/confirm` with `token_hash`, and that the route is listed in Supabase Redirect URLs.
- **Password recovery code is not received:** configure custom SMTP and add `{{ .Token }}` to the **Reset Password** template, as shown in [`supabase/README.md`](./supabase/README.md).
- **Password reset link is invalid:** confirm the **Reset Password** template sends `token_hash` and `type=recovery` to `/auth/recovery`, and that `/auth/recovery` is listed in Supabase Redirect URLs.
- **Session disappears after navigation:** check the Supabase environment variables in the deployment and redeploy.
- **PWA is not installable:** use HTTPS (or localhost), verify the manifest and icons in DevTools, and test against a production build.
- **The game does not work offline:** this is expected. Offline mode only serves the fallback page; missions and progress require a connection.
- **Old UI still appears after deploy:** clear site data or bump `CACHE_NAME` in `public/sw.js`.
- **Mission progress is not saved:** sign in, and check that all migrations are applied, including `20261231000000_stage_b_level_one.sql` and `20270101000000_stage_b_level_two.sql`. Level 2 is saved only after level 1 is complete. The result screen offers **Coba Simpan Lagi**.
- **Mission completion is rate-limited:** first-time completions have a 30-second cooldown. Wait, then retry the save; replays of an already-completed level are not limited.
- **Leaderboard shows only a notice:** this is intentional; the public ranking is closed.
