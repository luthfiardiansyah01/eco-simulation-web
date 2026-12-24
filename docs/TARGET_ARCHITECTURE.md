# Target architecture

> Mission game sections updated against commit `20997f5`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. Anything not marked **Implemented** is **Proposed**.

## Fixed decisions

1. VRASS is the main Environmental Learning & Simulation Platform.
2. One role-based mobile application.
3. The existing simulation engine is retained and integrated. (Since then the owner chose two-round games, which replaced the step-by-step screen; the map renderer and server verification were kept.)
4. The teacher platform supports responsive web and mobile.
5. Students aged 11–16 are the primary users.
6. Community and government have read-only access.
7. MVP priorities: environmental learning, adventure missions, simulation, assessment, gamification.
8. An operational flood early warning system is outside the MVP.

## Shape

```mermaid
flowchart TB
  subgraph App["One Next.js application, packaged with Capacitor"]
    S["Student area: learn, play, reflect"]
    T["Teacher area: classes, assignments, reports"]
    V["Viewer area: aggregated, read only"]
  end
  E["Mission games (two rounds)"]
  L["Learning and assessment layer"]
  DB[("Supabase: Auth, RLS, functions")]
  S --> E
  S --> L
  T --> DB
  V --> DB
  E --> DB
  L --> DB
```

One codebase serves all roles. The mobile app and the teacher's browser use the same screens and the same database; there is no second front end and no rewrite.

| Piece | Today | Target |
|---|---|---|
| Single application | **Implemented** | Keep |
| Role stored in the database | **Implemented** | Keep; add role-aware navigation |
| Student area | **Partial** (existing pages) | Add learning and assessment |
| Teacher area | **Partial** (placeholder, data rules) | Full class workflow |
| Viewer area | **Proposed** | Aggregates only |
| Android package | **Partial** (remote WebView) | Decide distribution before release |

## Engine integration

Learning is a layer around the mission games.

```mermaid
flowchart LR
  O[Learning objective] --> M[Mission briefing]
  M --> P[Play: two-round game]
  P --> F[Cause and effect feedback]
  F --> Q[Quiz and reflection]
  Q --> R[Points and achievements]
```

- **Retain** `src/lib/gameplay/`, `IsometricMap.tsx` and the flood simulator.
- **Feedback** follows each round, from `rainReport` and `seasonReport` (**Implemented**).
- **Assessment** is stored separately from game scores, so winning a mission is not treated as understanding it.
- **Rewards** that decide anything (achievements, unlocks) move to database functions, as progress already has.
- **Game logic** stays in `src/lib/gameplay/` as pure functions that the database can mirror (**Implemented**).
- **Flood simulation** may later be used as lesson content. It is not turned into a warning service.

## Students (11–16)

- Accounts issued through a school or teacher: class code, pseudonym and PIN, without a personal email. **Proposed**; needs server-side account creation with a secret key that never reaches the client.
- No real names, public rankings, chat or open profiles.
- Any ranking is limited to a class and uses pseudonyms or teacher-visible aliases.
- Readable on low-end phones: portrait-friendly where possible, larger text, short sessions.
- Guest play stays for trying the app, with nothing stored. **Implemented.**

## Teachers

Responsive screens to create a class, share its code, add an alias per student, assign missions, see attempts and quiz results, and export them. Teacher access stays limited to students in their own classes (**Implemented** in the database).

## Community and government

- Read only. No write path of any kind.
- Only totals and trends from database functions, never rows about individuals.
- Suppress any group below a minimum size (suggested: 10 students).
- Whether community and government need different views is an open decision; today there is one `viewer` value.

## Principles

1. Row level security is the protection; route guards are convenience.
2. The client is not trusted for results that count.
3. Database changes are additive migrations that can be applied to an existing project.
4. Collect the least data about children that the learning goal needs.

## Open questions

| Question | Why it matters |
|---|---|
| Online only, or must lessons work offline at school? | Offline play changes the data design; today it is not supported |
| Play Store, sideloaded APK, or web only? | Decides Android packaging and the families policy work |
| Which curriculum do learning objectives follow? | Needed before writing content |
| How long is student data kept? | Needed for privacy policy and deletion |
