# Implementation Roadmap

Dependency-ordered plan to move the current Naukri/LinkedIn prototype to the Paperclip architecture in `MASTER_SPEC.md`. No implementation performed in this audit.

## Sequencing principles
- Establish authoritative role/config/evaluation state before changing extension/web UX.
- Do not persist candidate identity/profile at any point.
- Keep legacy endpoints temporarily for extension compatibility behind explicit adapters.
- Ship vertical slices: role -> active role -> evaluation -> history.

## Phase 0 — Decisions & baselines (blocks all)

### T0.1 Architecture decisions record
- **Objective:** Resolve blocking ambiguities (spec filename, v1 contract strategy, BYOK vs server-managed Gemini key, LLM-vs-deterministic scoring authority, retention/legal owner).
- **Dependencies:** None.
- **Files/modules affected:** `MASTER_SPEC.md` reference alignment; new `architecture/DECISIONS.md` (future).
- **Expected output:** Approved decision log.
- **Acceptance criteria:** Each contradiction in gap analysis has an owner/decision.
- **Risks:** Delay; wrong assumption becomes rework.
- **Blocks subsequent work:** Yes.

## Phase 1 — Backend foundation (modular monolith)

### T1.1 Solution/module scaffolding
- **Objective:** Restructure backend into modules (`AuthZ`, `Organisations`, `Roles`, `RoleConfigurations`, `ActiveRoleAssignments`, `Evaluations`, `ProfileAnalysis`, `Scoring`, `Provider.Gemini`, `Audit`, `Retention`).
- **Dependencies:** T0.1.
- **Files/modules affected:** `NaukriMatcher.Api/Program.cs`, new module folders/namespaces, DI registration.
- **Expected output:** Compilable modular monolith with existing endpoints still working via adapters.
- **Acceptance criteria:** Existing `/api/evaluate`, `/api/analyze-profile`, `/api/evaluate/linkedin-recruiter`, `/api/generate-search-string` pass smoke tests.
- **Risks:** Regressions in extension.
- **Blocks subsequent work:** Yes.

### T1.2 PostgreSQL persistence foundation
- **Objective:** Add PostgreSQL schema/migrations for Organisation/User/Role/RoleConfigurationVersion/ActiveRoleAssignment/Evaluation/AuditEvent/DeletionEvent.
- **Dependencies:** T1.1.
- **Files/modules affected:** new persistence project/module, migrations, connection config, Docker compose/dev config.
- **Expected output:** Versioned schema with constraints (unique active assignment per user, immutable published config).
- **Acceptance criteria:** Migrations apply; constraints reject invalid states.
- **Risks:** Schema drift; over-modeling.
- **Blocks subsequent work:** Yes.

### T1.3 Authentication and organisation isolation
- **Objective:** Integrate managed IdP JWT validation and org-scoped authorization.
- **Dependencies:** T1.2.
- **Files/modules affected:** `Program.cs` auth pipeline, `AuthZ` module, all endpoint groups.
- **Expected output:** Protected `/api/v1/*` endpoints with user/org context.
- **Acceptance criteria:** Unauthenticated/expired requests rejected; cross-org access impossible in tests.
- **Risks:** Extension auth complexity.
- **Blocks subsequent work:** Yes.

## Phase 2 — Role domain

### T2.1 Role CRUD + lifecycle
- **Objective:** Implement role entity and lifecycle transitions.
- **Dependencies:** T1.3.
- **Files/modules affected:** Roles module, DB tables, `/api/v1/roles*`.
- **Expected output:** Create/read/list/update metadata; activate/pause/archive/restore rules enforced.
- **Acceptance criteria:** Draft not evaluatable/assignable; pausing/archiving active role clears assignment; no auto-replacement.
- **Risks:** State transition bugs.
- **Blocks subsequent work:** Yes.

### T2.2 Role configuration versioning
- **Objective:** Draft/proposed/published immutable config versions.
- **Dependencies:** T2.1.
- **Files/modules affected:** RoleConfigurations module, DTOs, `/api/v1/roles/{id}/configuration*`.
- **Expected output:** Publish creates new version; published versions immutable.
- **Acceptance criteria:** Edits do not mutate prior versions; version number increments; evaluation references captured version.
- **Risks:** Migration of legacy JD fields.
- **Blocks subsequent work:** Yes.

### T2.3 Global active-role assignment
- **Objective:** One active role per recruiter, centrally stored/synced.
- **Dependencies:** T2.2.
- **Files/modules affected:** ActiveRoleAssignments module, `/api/v1/active-role`.
- **Expected output:** Get/set/clear active role with assignment_version.
- **Acceptance criteria:** Only active roles assignable; one assignment per user; clear on pause/archive.
- **Risks:** Race conditions.
- **Blocks subsequent work:** Yes.

## Phase 3 — Evaluation core

### T3.1 Versioned evaluation contracts
- **Objective:** Define v1 evaluation/profile-audit contracts including role/config version IDs, idempotency key, explicit states.
- **Dependencies:** T2.3.
- **Files/modules affected:** DTOs/contracts, API endpoints, OpenAPI/schema docs.
- **Expected output:** `/api/v1/evaluations` and `/api/v1/profile-audits`.
- **Acceptance criteria:** Requests without role/config version rejected; state fields explicit.
- **Risks:** Breaking extension.
- **Blocks subsequent work:** Yes.

### T3.2 Deterministic rubric + validation layer
- **Objective:** Move verdict/knockout/confidence authority to deterministic validator; LLM supplies structured evidence.
- **Dependencies:** T3.1.
- **Files/modules affected:** `Scoring` module, `GeminiService` refactor, tests.
- **Expected output:** Rubric-versioned scoring/knockout/confidence/insufficient-evidence rules.
- **Acceptance criteria:** Knockout cannot be overridden by score; unknown != failed; insufficient evidence possible.
- **Risks:** Behaviour change vs current prompt-only outputs.
- **Blocks subsequent work:** Yes.

### T3.3 Privacy minimisation & safe logging
- **Objective:** Enforce allowlisted persistence and redacted logs/errors.
- **Dependencies:** T3.1.
- **Files/modules affected:** logging config, DTO mappers, Gemini provider, middleware.
- **Expected output:** No candidate identity/profile/CV/raw prompt/response persistence; redacted logs.
- **Acceptance criteria:** Automated tests confirm no forbidden fields stored/logged; error payloads safe.
- **Risks:** Debuggability loss.
- **Blocks subsequent work:** Yes.

### T3.4 Evaluation persistence + history APIs
- **Objective:** Persist minimised completed/failed evaluation records and expose history.
- **Dependencies:** T3.2, T3.3.
- **Files/modules affected:** EvaluationStore/History modules, DB, `/api/v1/roles/{roleId}/evaluations`.
- **Expected output:** Immutable evaluation records with version metadata.
- **Acceptance criteria:** Records retrievable by role; version filters work; no candidate identity stored.
- **Risks:** Data shape mistakes become migrations.
- **Blocks subsequent work:** Yes.

### T3.5 Retention and deletion jobs
- **Objective:** Implement 12-month default retention and deletion events.
- **Dependencies:** T3.4.
- **Files/modules affected:** Retention worker, DeletionEvent/AuditEvent writes.
- **Expected output:** Scheduled expiry deletion.
- **Acceptance criteria:** Expired records removed; deletion events recorded; no candidate data in events.
- **Risks:** Incorrect deletion scope.
- **Blocks subsequent work:** No (but required before release).

## Phase 4 — Extension integration

### T4.1 Extension auth + active-role context
- **Objective:** Replace local JD authority with authenticated active-role retrieval.
- **Dependencies:** T2.3, T1.3.
- **Files/modules affected:** `naukri-extension/background.js`, `popup.js`, `popup.html`, manifest permissions.
- **Expected output:** Sign-in state, active role display, explicit no-role state.
- **Acceptance criteria:** Extension shows same active role as web/API; no silent role selection.
- **Risks:** Auth UX friction.
- **Blocks subsequent work:** Yes.

### T4.2 Evaluation/profile-audit contract migration
- **Objective:** Send role/config version references + transient candidate payload; handle new result schema.
- **Dependencies:** T3.4, T4.1.
- **Files/modules affected:** `content.js`, `popup.js`, `background.js`.
- **Expected output:** v1 evaluation calls; legacy path behind feature flag.
- **Acceptance criteria:** Evaluations include role/config version; UI shows explicit loading/success/failure/insufficient-evidence states.
- **Risks:** DOM extraction regressions on Naukri/LinkedIn.
- **Blocks subsequent work:** Yes.

### T4.3 Error/state handling & sync
- **Objective:** Handle expired auth, role switched elsewhere, archived role, provider failure, config conflict.
- **Dependencies:** T4.2.
- **Files/modules affected:** extension UI/state handling.
- **Expected output:** Deterministic user-visible states and recovery actions.
- **Acceptance criteria:** No fabricated results; refresh on assignment version change.
- **Risks:** Edge-case complexity.
- **Blocks subsequent work:** No.

## Phase 5 — Web application

### T5.1 Web app foundation
- **Objective:** Create React+TS app with auth and API client.
- **Dependencies:** T1.3.
- **Files/modules affected:** new `web/` (or `apps/web/`) project.
- **Expected output:** Authenticated shell.
- **Acceptance criteria:** User can sign in and call `/api/v1/me`.
- **Risks:** Scope creep.
- **Blocks subsequent work:** Yes.

### T5.2 Role workspace & configuration
- **Objective:** Active-role overview, role create/edit/publish/activate/pause/archive/restore.
- **Dependencies:** T2.3, T5.1.
- **Files/modules affected:** web role pages/components, API client.
- **Expected output:** Role-centred workspace.
- **Acceptance criteria:** Version history visible; active-role rules enforced.
- **Risks:** Complex form/state model.
- **Blocks subsequent work:** Yes.

### T5.3 Evaluation history & intelligence
- **Objective:** Role history and version-aware aggregates.
- **Dependencies:** T3.4, T5.2.
- **Files/modules affected:** web history/intelligence views, analytics endpoints.
- **Expected output:** Individual history and aggregate views.
- **Acceptance criteria:** Version-labelled comparisons; no identity fields; small-group safeguards.
- **Risks:** Reidentification through sparse aggregates.
- **Blocks subsequent work:** No.

## Phase 6 — Validation & release

### T6.1 Automated test suite
- **Objective:** Unit/integration/contract tests for invariants.
- **Dependencies:** relevant phase outputs.
- **Files/modules affected:** backend tests, extension tests, web tests, CI.
- **Expected output:** Coverage for role lifecycle, versioning, active role, rubric/knockout, privacy minimisation.
- **Acceptance criteria:** CI green; privacy assertions included.
- **Risks:** Slow pipeline.
- **Blocks subsequent work:** Release-blocking.

### T6.2 Security/privacy review
- **Objective:** Threat model, logging review, data minimisation verification.
- **Dependencies:** T3.3, T4.2, T5.2.
- **Files/modules affected:** API logging/auth/config, extension storage.
- **Expected output:** Review report and fixes.
- **Acceptance criteria:** No forbidden candidate fields persisted; secrets managed.
- **Risks:** Requires legal/privacy input.
- **Blocks subsequent work:** Release-blocking.

### T6.3 Observability & ops
- **Objective:** Metrics/traces/alerts and runbooks.
- **Dependencies:** T1.1, T3.4.
- **Files/modules affected:** telemetry config, dashboards/docs.
- **Expected output:** Operational visibility.
- **Acceptance criteria:** Request/evaluation failure rates observable without PII.
- **Risks:** Accidental PII in telemetry.
- **Blocks subsequent work:** Release-blocking.

## Suggested first implementation milestone (MVP foundation)

**Milestone M1: Authoritative role + active-role + versioned evaluation skeleton (no web UI yet).**
- Deliver T1.1-T1.3, T2.1-T2.3, T3.1-T3.4 (minimal), T4.1.
- Outcome: extension can authenticate, fetch active role, submit an evaluation tied to role+config version, and backend stores a minimised immutable result.
- Why first: establishes the spec's core invariant (`Role -> Evaluation -> Result`) and removes local-JD-as-authority drift.

## Dependency summary

- Foundation: T0.1 -> T1.1 -> T1.2 -> T1.3.
- Role core: T1.3 -> T2.1 -> T2.2 -> T2.3.
- Evaluation core: T2.3 -> T3.1 -> (T3.2 + T3.3) -> T3.4.
- Extension: T2.3/T1.3 -> T4.1 -> T3.4 -> T4.2 -> T4.3.
- Web: T1.3 -> T5.1; T2.3+T5.1 -> T5.2; T3.4+T5.2 -> T5.3.
- Release: T6.1/T6.2/T6.3 after corresponding features.
