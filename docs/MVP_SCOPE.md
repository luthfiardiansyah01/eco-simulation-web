# MVP scope

> Mission game sections updated against commit `befaf37`, home page and guide sections against `98521e3`, and motion sections against `59b9615`, 25 December 2026; the rest was verified against `2771a34`, 23 December 2026. Acceptance criteria are **Proposed** and need agreement. Live database status updated at `5b0fb06`, 27 December 2026.

**Goal:** a teacher can run a class session in which students aged 11–16 learn about a river ecosystem through a mission, show what they understood, and the teacher can see the result.

## In scope

| Area | Acceptance criteria | Status today |
|---|---|---|
| Environmental learning | Each mission states a learning objective; players get an explanation of cause and effect | **Implemented**; text needs teacher review |
| Adventure missions | Choose region and mission, read the briefing, play, succeed or fail, try again | **Partial**: two missions |
| Simulation | Actions change the environment predictably; readable on a phone | **Implemented** as two-round games; tested at phone screen sizes, and reported fine by the owner on one phone |
| Assessment | Short quiz and one reflection per mission, stored per student | **Implemented**; content needs teacher review |
| Gamification | Points and achievements granted by the server; promised rewards really unlock | **Implemented** |
| Attempt history | Completed, failed and abandoned runs are recorded and verified | **Implemented** |
| Student accounts | Pseudonymous, safe for children, issued through a class | **Implemented**; not yet tried against a real Supabase project |
| Teacher basics | Create a class, add students, identify them, assign a mission, see results, export; on laptop and phone | **Partial**: everything except assigning a mission; export needs a browser, not the Android app |
| Privacy | No personal data public; account and data can be deleted | **Implemented** in code; live state **Unknown** |
| Languages | Indonesian and English for all new text | **Implemented** for existing text |

## Out of scope

| Item | Existing code | Treatment |
|---|---|---|
| Operational flood early warning | Official data mode and rain panel in `/flood` | Keep, do not develop, do not present as a warning service |
| Push notifications and sensor integration | None | Not planned |
| Public or global leaderboard | Closed | Stays closed |
| Offline play | None | Not planned unless schools require it. A friendly offline screen in the APK is deferred |
| iOS app | None | Not planned |
| Chat, social features, user content | None | Not planned |
| Sandbox "free roam" | A disabled card on the home page | Not planned |

The **flood simulation** already exists and is educational, labelled "DATA SIMULASI". It stays as it is and is not expanded for the MVP.

## Interpretations to confirm

1. Teacher basics are part of the MVP, because assessment is of little use if no one can read it.
2. The community and government read-only views come **after** the MVP. Read-only access is a fixed decision, but these views are not among the listed MVP priorities and need real data first.
3. Whether to hide the official-data mode from students is undecided.

## Release conditions

- Database migrations applied and checked on the real project (done 27 December 2026; repeat after each new migration).
- Automated checks pass.
- Tested on at least one low-end Android phone and a weak network.
- Learning content reviewed by a teacher.
- Both missions tried by a few students without help.
- Privacy text and consent process reviewed by someone qualified.
