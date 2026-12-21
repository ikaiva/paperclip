# Paperclip — Website Module

**Status:** Implemented as an isolated, mock-backed website module.  
**Scope:** All website routes and state transitions from the completed design.  
**Boundary:** No production backend, API, database, authentication provider, deployment, build dependency, or extension file is modified.

This is the implementation track for the website. It is intentionally separated from:

- `design/prototype/` — the behavioural design reference.
- `implementation-plan/` — the untouched website backlog and decision register.
- `Naukri_Automation/naukri-extension/` — the production extension source.

## Why this is isolated

The real build depends on backend authority (gates G1–G5 in `implementation-plan/BUILD_BACKLOG.md`). Until those services exist, this module uses a mock API seam that enforces the same rules in memory. The UI does not own role truth: every role, configuration, lifecycle, and active-assignment mutation passes through `api.js`.

## Run locally

```powershell
python -m http.server 4174 --directory web
```

Open `http://127.0.0.1:4174/`.

Use hash routes, for example:

- `#/` — active role workspace or no-active-role setup
- `#/roles`
- `#/roles/new`
- `#/roles/role_backend/configuration`
- `#/roles/role_backend/evaluations`
- `#/roles/role_backend/evaluations/EV-2026-00122`
- `#/roles/role_backend/intelligence`
- `#/settings/account`
- `#/settings/privacy`
- `#/settings/prototype`
- `#/sign-in`

## Files

| File | Responsibility |
|---|---|
| `index.html` | Module entry point; loads seed data, API seam, then app. |
| `data.js` | Fictional seed data only. No real candidate or production data. |
| `api.js` | Mock API seam and authoritative in-memory domain rules. |
| `app.js` | Routes, views, rendering, event handling, and state display. |
| `styles.css` | Design-system-aligned styles. |
| `assets/` | Approved brand artwork and self-hosted IBM Plex fonts, copied unmodified from the design reference. |
| `tests/validate.js` | Regression harness for all implemented states and transitions. |
| `API_SEAM.md` | Contract and replacement guidance for a real `/api/v1` client. |

## Implemented routes and states

| Area | Implemented behaviour |
|---|---|
| Workspace | Opens into the active role; facts-only review panel (exact figures, proportional verdict/evidence bars, binary state list); recent evaluations; needs-attention; role snapshot; readiness and shared-context banners. |
| No active role | Explicit setup state; no automatic fallback; role-scoped navigation disabled. |
| Roles | Lifecycle filters; assignment eligibility; evaluation readiness; lifecycle, pause, archive, restore, reactivate, and set-active actions. |
| Create role | Creates Draft only; lands on Configuration; does not activate or assign. |
| Configuration | Draft editor, Save draft, Discard draft, Publish immutable version, version history, summary comparison, conflict protection. |
| Evaluations | Version/verdict/status filters; canonical verdicts; failed status separated from verdict; no candidate identity fields. |
| Evaluation detail | Pinned version, “not recalculated”, evidence tables, missing evidence vs not met, knockout separated from score, engine/rubric metadata. |
| Intelligence | Version-scoped aggregates; proposed small-cohort suppression; explicit cross-version comparison; no unique-candidate counts. |
| Settings | Account/org, privacy/data copy, proposal labels, demo state controls, sign-out. |
| Authentication | Authenticated, Expired, Unauthenticated, Unavailable; intended route restored after simulated sign-in. |

## Confirmed rules enforced

- Only `Active` lifecycle roles can be assigned as the global active role.
- Creating a role creates a Draft and changes nothing else.
- Publishing is separate from lifecycle activation and global assignment.
- A published configuration is required before evaluations, not before assignment.
- Pause/archive clears active assignment; no replacement role is auto-selected.
- Restore returns to Draft by default; activation to Active is explicit.
- Published configuration versions are immutable; evaluations stay pinned to their original version.
- `Failed` is an evaluation status, not a verdict.
- Missing evidence is never presented as confirmed absence.
- Cross-version comparisons are explicitly labelled; cohorts below the proposed threshold are suppressed.
- No candidate identity data is rendered, stored, analysed, or logged by the module.

## Provisional/proposed values still labelled in-product

- Confidence scale: High / Medium / Low / Unknown.
- Small-cohort suppression threshold: 10 completed evaluations.
- Field-level version diff UI is a proposal; summary comparison is implemented.
- Retention/export controls remain placeholders pending policy sign-off.
- Auth is simulated; a managed IdP is a real implementation dependency.

## Validation

The regression harness covers the 75 reference scenarios plus module-seam checks.

```powershell
# From this folder, after installing jsdom for the test harness only:
npm install jsdom --no-save
node tests/validate.js
```

If jsdom is available elsewhere, set `NODE_PATH` to that `node_modules` folder before running `node tests/validate.js`.

Latest result: `Checks: 98, passed: 98, failed: 0`.

## Not included

- Production API, database, auth, or deployment.
- Extension UI or behavior changes.
- Real AI evaluation calls.
- Candidate profile/identity ingestion.
- Import of `design/prototype/data.js` into any production build.
