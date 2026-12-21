# 06A — Prototype Validation Record

**Status:** Complete for website design phase.  
**Artifact:** `design/prototype/` (isolated from production code, services, and data).  
**Validation date:** 2026-12-17.

## 1. Purpose

This record confirms that the low-fidelity working prototype covers the required website flows and exceptional states before implementation handoff. It is a design-phase validation only; it is not a product QA sign-off and does not exercise any backend.

## 2. How to run the prototype

1. Open `design/prototype/index.html` in a modern browser. A local static server is recommended so the bundled fonts load reliably, e.g. from the repository root: `python -m http.server 4173 --directory design/prototype`.
2. Navigation uses hash routes: `#/`, `#/sign-in`, `#/roles`, `#/roles/new`, `#/roles/:id`, `#/roles/:id/configuration`, `#/roles/:id/evaluations`, `#/roles/:id/evaluations/:evaluationId`, `#/roles/:id/intelligence`, `#/settings/account`, `#/settings/privacy`, `#/settings/prototype`.
3. Use **Settings → Prototype controls** to reach setup, draft, conflict, stale-context, auth, and reset states.

**Isolation guarantees:** the prototype references only local `data.js`, `app.js`, `styles.css`, and copied brand assets under `design/prototype/assets/`. It makes no network calls, uses no production credentials, and contains fictional recruiter/org/role/evaluation data only. The shell marks it as a prototype.

## 3. Validation method

The prototype was loaded in a headless DOM (jsdom) in a temporary folder outside the repository, with the real `index.html`, `data.js`, and `app.js` injected unchanged. Scripted interactions clicked real controls, changed real form values, and dispatched real `submit`/`change`/`input`/`click`/`hashchange` events. Console and DOM errors were captured.

**Result: 75 checks, 75 passed, 0 failed, 0 captured runtime errors.**

## 4. Coverage

| Required flow / state | Prototype path | Result |
|---|---|---|
| Open into active role workspace | `/` → Senior Backend Engineer, Config v3, recent evaluations | Pass |
| Active role shown in shell and shared with extension | Topbar role switcher + Shared context card | Pass |
| Assignment eligibility: Active lifecycle only; Paused/Draft excluded | Role switcher | Pass |
| Published config treated as evaluation readiness, not assignment eligibility | Roles list, role detail, workspace banner | Pass |
| Role management list, lifecycle filter, active marker | `/roles` | Pass |
| Create role creates Draft; no lifecycle activation or assignment | `/roles/new` → QA Analyst config | Pass |
| Publish requires confirmation; creates immutable v1 snapshot | QA Analyst configuration | Pass |
| Draft → Active lifecycle transition is separate from assignment | Activate role lifecycle confirmation | Pass |
| Set active role with consequence confirmation | QA Analyst → workspace | Pass |
| Switch active role; no automatic re-selection of previous role | Role switcher → backend role | Pass |
| Evaluation history with ID, time, verdict, score, confidence, version, status | `/roles/:id/evaluations` | Pass |
| Version + status filters and clear-filters recovery | Evaluation history | Pass |
| Insufficient Evidence vs Missing evidence is explicit | EV-2026-00122 | Pass |
| Failed evaluation has no verdict or score; engine/rubric from data | EV-2026-00119 | Pass |
| Knockout shown separately from weighted score | EV-2026-00121 | Pass |
| Role intelligence version scope; proposed suppression threshold 10 | `/roles/role_backend/intelligence` | Pass |
| Explicit, labelled cross-version comparison | Intelligence → All versions | Pass |
| Configuration version history and informational summary comparison | `/roles/role_backend/configuration` | Pass |
| Draft edits survive navigation; Save draft and Discard draft work | Config form → workspace → config | Pass |
| Publishing v4 does not overwrite v3 or recalculate pinned evaluations | Config publish → EV-2026-00124 | Pass |
| Config conflict blocks publish until reload | Prototype controls → Configuration | Pass |
| Role switched elsewhere banner + refresh shared context | Prototype controls → Workspace | Pass |
| No-active-role setup state; role-scoped nav disabled | Clear active role → `/` | Pass |
| Pause clears assignment with no auto-replacement | Workspace role actions → Pause | Pass |
| Paused → Archive, Archive → Draft, Draft → Active, then set active | Role detail lifecycle paths | Pass |
| Simulated auth states: unauthenticated, expired, unavailable | `/sign-in` + Prototype controls | Pass |
| Reset restores seeded data, auth, filters, and flags | Prototype controls → Reset | Pass |

## 5. Observations and gaps (carried into handoff)

These are deliberate prototype limitations or unconfirmed decisions, not defects in the confirmed product model.

1. **In-memory only.** All mutations live in the browser tab until reload. No persistence layer is simulated; Reset restores seeded data.
2. **Authentication is simulated only.** The prototype covers Authenticated, Expired, Unauthenticated, and Unavailable states with local controls. It does not connect to a managed IdP and does not implement real session handling.
3. **Evaluation initiation is out of scope.** The prototype displays results; it does not simulate the extension collecting candidate data or initiating evaluation. No external service is contacted.
4. **Version comparison is summary-level.** It compares recorded change summaries and states that evaluations are not recalculated. Field-level side-by-side diff remains **[Proposal]** per `02_INFORMATION_ARCHITECTURE.md`.
5. **Intelligence suppression threshold is proposed, not confirmed.** The prototype uses 10 completed evaluations, matching the proposed value in `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`; privacy/product confirmation is still required.
6. **Confidence scale is proposed.** High / Medium / Low / Unknown is labelled **[Proposal]** in the UI and in `05_EVALUATION_EXPERIENCE.md`.
7. **Save/discard draft is an in-memory simulation.** Draft edits are actually retained in the prototype tab and kept separate from published versions. Publishing remains the only operation that creates a version.
8. **Restore target is confirmed.** Restore returns a Paused/Archived role to Draft; explicit activation to Active and global assignment are separate actions. Direct Paused → Active and Archived → Active reactivation paths are also shown.
9. **Brand assets/fonts are copied, not modified.** The prototype uses the existing dark logomark/wordmark and IBM Plex Sans/Mono files without altering production brand assets.

## 6. Files used

- `design/prototype/index.html` — entry point.
- `design/prototype/app.js` — routing, rendering, confirmed state transitions, simulated auth, event handling.
- `design/prototype/data.js` — fictional roles, immutable version snapshots, evaluations, engine/rubric metadata.
- `design/prototype/styles.css` — low-fidelity styling using existing brand tokens and self-hosted IBM Plex fonts.
- `design/prototype/assets/` — copied brand SVGs and fonts.

No production backend, API, database, extension, auth, deployment, dependency, or brand asset was modified.
