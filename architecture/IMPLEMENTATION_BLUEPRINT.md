# Implementation Blueprint

**Status:** Definitive milestone-by-milestone execution plan. Documentation only.

## M1 — Domain foundation

- **Objective:** Create authoritative persistence and tenant/user/role domain.
- **Prerequisites:** T0 decisions (spec filename, IdP choice, secret strategy).
- **Create/modify:** `NaukriMatcher.Api/Domain/*`, `Infrastructure/Persistence/*`, migrations, `Program.cs` module wiring, Docker compose for Postgres (proposal).
- **DB changes:** create Organisation, User, Role tables.
- **API:** internal service layer only; optional `/api/v1/me` skeleton behind feature flag.
- **Extension/Web:** none.
- **Tests:** migration tests, role lifecycle unit tests, org isolation query tests.
- **Acceptance:** DB applies cleanly; Draft role can be created/read; cross-org read denied.
- **Failure conditions:** any candidate PII column added; missing org_id scoping.
- **Risks:** schema churn.
- **Deliverable:** runnable API with Postgres and role CRUD domain.

## M2 — Role authority

- **Objective:** Implement immutable config versions and global active role.
- **Prerequisites:** M1.
- **Create/modify:** RoleConfigurations, ActiveRoleAssignments modules; `/api/v1/roles*`, `/api/v1/roles/{id}/configurations*`, `/api/v1/active-role`.
- **DB changes:** RoleConfigurationVersion, ActiveRoleAssignment; immutability trigger; unique active assignment.
- **API:** versioned role/config/active-role contracts.
- **Extension:** read-only active-role fetch prototype (behind flag).
- **Web:** none.
- **Tests:** version immutability, publish increments, only Active assignable, pause/archive clears assignment, no auto-replacement.
- **Acceptance:** recruiter can create role, publish config v1/v2, explicitly activate role; historical version remains unchanged.
- **Failure conditions:** editing mutates published version; active assignment points to non-active role.
- **Risks:** concurrency conflicts.
- **Deliverable:** authoritative role/config/active-role API.

## M3 — Evaluation engine

- **Objective:** Versioned evaluation/profile-audit engine with deterministic validation.
- **Prerequisites:** M2.
- **Create/modify:** Evaluations, Scoring, Provider.Gemini, ProfileAnalysis modules; refactor `GeminiService`; add v1 evaluation endpoints.
- **DB changes:** Evaluation table (status/result/versions/retention/idempotency) but can start with minimal fields.
- **API:** `POST /api/v1/evaluations`, `POST /api/v1/profile-audits`, `GET /api/v1/evaluations/{id}`.
- **Extension:** adapter compatibility; no UI switch required.
- **Web:** none.
- **Tests:** schema validation, forbidden-field rejection, knockout beats score, unknown!=failed, insufficient-evidence, idempotency, provider failure.
- **Acceptance:** evaluation pinned to role/config version; deterministic validator controls verdict; no fabricated result on provider failure.
- **Failure conditions:** LLM-only verdict path; PII accepted/persisted.
- **Risks:** prompt/schema brittleness.
- **Deliverable:** safe v1 evaluation engine.

## M4 — Evaluation records

- **Objective:** Minimized persistence, history, retention foundations.
- **Prerequisites:** M3.
- **Create/modify:** EvaluationStore/History/Retention/Audit modules.
- **DB changes:** indexes, retention_expiry, AuditEvent, DeletionEvent.
- **API:** `GET /api/v1/roles/{roleId}/evaluations`, admin retention run/internal job.
- **Extension:** optional read of recent evaluations (later).
- **Web:** history API consumer readiness.
- **Tests:** no forbidden columns/data persisted, history filters by version, retention deletion, audit/deletion events emitted.
- **Acceptance:** completed evaluation retrievable by role without candidate identity; expired records deleted.
- **Failure conditions:** raw payload in DB/logs; cross-version aggregate mixed by default.
- **Risks:** retention legal mismatch.
- **Deliverable:** durable, minimised evaluation records.

## M5 — Extension integration

- **Objective:** Migrate extension to authoritative active role and v1 contracts.
- **Prerequisites:** M2, M3, M4.
- **Create/modify:** `naukri-extension/background.js`, `popup.js`, `popup.html`, `content.js`, manifest permissions/CSP as needed.
- **DB/API:** no schema change except bugfixes; use v1 endpoints.
- **Extension changes:** OIDC sign-in, active-role fetch/sync, role missing state, v1 evaluate/audit calls, idempotency keys, explicit error states, link to web app.
- **Web:** none.
- **Tests:** extension manual fixtures + automated contract tests; Naukri/LinkedIn DOM fixture tests where feasible.
- **Acceptance:** same active role as backend; evaluation uses role/config version; no local JD authority; expired auth handled.
- **Failure conditions:** extension stores authoritative role/evaluation records locally; candidate PII sent in forbidden fields.
- **Risks:** auth UX and DOM selector drift.
- **Deliverable:** extension on v1.

## M6 — Web application

- **Objective:** Role workspace, configuration, history, intelligence.
- **Prerequisites:** M2-M4; M5 can run in parallel after M4 APIs stabilize.
- **Create/modify:** new `web/` app.
- **DB/API:** intelligence endpoint, account/privacy endpoints as needed.
- **Web changes:** active-role home, role CRUD/lifecycle, config publish/version history, evaluation history, version-aware intelligence, account/privacy controls.
- **Extension:** deep-link to web role pages.
- **Tests:** UI integration/e2e, auth guards, version filter/comparison labels, empty/no-active-role states.
- **Acceptance:** recruiter can manage roles and inspect history/intelligence for active role; no candidate identity shown.
- **Failure conditions:** web computes business rules conflicting with backend; cross-version charts unlabeled.
- **Risks:** overbuilding UI before API stability.
- **Deliverable:** usable Paperclip web workspace.

## Migration strategy

- Strangler pattern: keep legacy endpoints as adapters to new services.
- Feature flags: `legacyEndpoints`, `byokDevOnly`, `v1Extension`.
- Order: backend authority first, extension second, web third.
- Retire legacy endpoints only after zero-usage telemetry window.

## Rollback

- Per-milestone rollback by feature flag or deployment rollback.
- DB migrations forward-only with backward-compatible additive changes where possible.
- Never rollback by deleting audit/deletion evidence.
