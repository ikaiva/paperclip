# Build Backlog

**Status:** Planning only. Ready to be converted into engineering tickets after sign-off.  
**Scope:** Website build work and the required backend/contract dependencies.  
**Sources:** `architecture/IMPLEMENTATION_ROADMAP.md`, `architecture/IMPLEMENTATION_BLUEPRINT.md`, `design/09_IMPLEMENTATION_HANDOFF.md`, `architecture/DATA_AND_API_CONTRACTS.md`.

## 1. Sequencing principles

1. Establish authoritative role, configuration version, active-assignment, and evaluation state before functional web UI.
2. Ship vertical slices: role → active role → evaluation → history → intelligence.
3. Keep the web thin: business rules stay in the backend; the web consumes contracts.
4. Keep legacy endpoints as temporary adapters behind feature flags where extension compatibility requires them.
5. Never persist candidate identity/profile data, and never create identity indirectly through logs, analytics, or metadata.
6. Use the 75 prototype checks as the minimum web regression set, adapted to real APIs and real auth.

## 2. Gates

| Gate | Name | Exit criteria | Blocks |
|---|---|---|---|
| G0 | Decisions & baseline | D1–D10 have owners, decisions, and dated sign-off, or an explicit “proceed with labelled provisional value” note. Design v1 baseline accepted. All implementation work. |
| G1 | Backend foundation | Modular monolith, persistence, auth/org isolation, `/api/v1/me` skeleton, existing smoke tests still pass. Role domain work. |
| G2 | Role authority | Role CRUD/lifecycle, immutable config versions, one active assignment per user, assignment clears on pause/archive. Web role/workspace work. |
| G3 | Evaluation core | Versioned eval contracts, deterministic validation, privacy allowlist, immutable minimised records/history. Evaluation web pages. |
| G4 | Privacy/release | Logging redaction, forbidden-field rejection, retention job, org-isolation tests, security/privacy review signed. Production release. |
| G5 | Web readiness | Web shell and role/workspace pages consume real APIs; state transitions are backend-authoritative. History/intelligence/settings. |

Open decisions do **not** all block the shell/workspace build. Per `design/09_IMPLEMENTATION_HANDOFF.md`, isolated UI work may proceed when decisions are visibly labelled and values are configurable.

## 3. Master backlog

Status is `Planned` for every item. No implementation has started.

| Epic | Task IDs | Outcome | Depends on | Acceptance evidence | Decision exposure |
|---|---|---|---|---|---|
| Decisions baseline | T0.1; future `architecture/DECISIONS.md` | Approved decision log; spec filename aligned; strategy decisions recorded. | None | Every contradiction/ambiguity has an owner, decision, and date. | D1–D10 |
| Backend foundation | T1.1, T1.2, T1.3; Blueprint M1 | Modular monolith; PostgreSQL schema; auth and org isolation; existing endpoints still work via adapters. | G0 | Migrations apply; legacy smoke tests pass; cross-org access denied; no candidate PII columns. | D1, D2, D6, D9 |
| Role CRUD + lifecycle | T2.1; Blueprint M2 | Create/read/list/update roles; Draft/Active/Paused/Archived rules enforced server-side. | T1.3 | Draft not assignable; pause/archive clears active assignment; no auto-replacement. | Confirmed rules only |
| Config versioning | T2.2; Blueprint M2 | Draft/proposed/published immutable config versions; publish increments version. | T2.1 | Published versions cannot be mutated; evaluations reference captured version. | Confirmed rules only |
| Active-role assignment | T2.3; Blueprint M2 | One active role per recruiter; get/set/clear with `assignmentVersion`. | T2.2 | Only Active lifecycle roles assignable; publish is separate from assignment; conflicts detected. | Confirmed rules only |
| Eval contracts | T3.1; Blueprint M3 | `/api/v1/evaluations`, `/api/v1/profile-audits`, explicit states and version references. | T2.3 | Requests without role/config version rejected; idempotency required. | D8 affects scope |
| Deterministic scoring | T3.2; Blueprint M3 | Rubric-versioned scoring, knockout, confidence, insufficient-evidence rules. | T3.1 | Knockout cannot be overridden by score; unknown ≠ failed; LLM output not authoritative alone. | D7 |
| Privacy minimisation | T3.3; Blueprint M3/M4 | Allowlist mapper; forbidden-field rejection; redacted logs/errors. | T3.1 | Automated tests confirm no forbidden fields stored/logged. | D3, D4, D5 |
| Evaluation history | T3.4; Blueprint M4 | Immutable minimised records; role history APIs; version/status filters. | T3.2 + T3.3 | Records retrievable by role; no candidate identity; version filters work. | D4 affects retention metadata |
| Retention/deletion | T3.5; Blueprint M4 | Expiry deletion; audit/deletion events. | T3.4 | Expired records removed; events contain no candidate data. | D4, D3 |
| Extension integration dependency | T4.1–T4.3; Blueprint M5 | Extension resolves authoritative active role and sends v1 contracts; explicit error states. | T2.3, T3.4, T1.3 | Same active role as web; no local JD authority; no fabricated results. | D2, D5, D8 |
| Web foundation | W1 / T5.1 | React+TS app, auth guards, API client, authenticated shell, no-active-role state. | T1.3, G5 planning inputs | Sign-in and `/api/v1/me` work; unauth/expired states handled. | D2 |
| Role management + configuration | W2 / T5.2 | Create Draft, edit draft config, publish immutable version, lifecycle actions, version history/comparison. | T2.1–T2.3, W1 | Publish creates vN+1; history shows author/date; comparison labelled informational. | Confirmed rules; D10 not involved |
| Active Role Workspace | W3 / T5.2 | Default landing for active role; metrics, recent evals, needs-attention, role snapshot, readiness banners. | T2.3, W2 | Opens directly into active role; no auto-select when none; state banners match design. | D10 only for intelligence links |
| Evaluation history + detail | W4 / T5.3 | Version/verdict/status filters; immutable explainable detail; failed state. | T3.4, W3 | No identity columns; failed shows `—`; pinned version and “not recalculated” stated. | D7 labels, D10 indirectly |
| Role Intelligence | W5 / T5.3 | Version-scoped aggregates, explicit cross-version comparison, suppression states. | T3.4, W4 | Default scope = latest published version; comparisons labelled; no unique-candidate counts. | D10 |
| Settings | W6 | Account/org context, privacy/data copy, placeholders, sign-out. | W1 | Proposal-only controls marked; no client-side secrets. | D2, D3, D4 |
| Polish & accessibility | W7 / T6.1 | Responsive collapse, focus/keyboard audit, reduced motion, content review. | W1–W6 | WCAG 2.1 AA checklist passes; terminology matches design handoff. | None |
| Automated tests | T6.1 | Unit/integration/contract/UI tests for invariants. | Relevant epics | CI green; privacy assertions included; prototype scenarios ported. | D7, D10 values configurable |
| Security/privacy review | T6.2 | Threat model, logging review, data-minimisation verification. | T3.3, T4.2, W2 | No forbidden candidate fields persisted; secrets managed. | D2–D5, D9 |
| Observability & ops | T6.3 | Metrics/traces/alerts/runbooks without PII. | T1.1, T3.4 | Failure rates observable; telemetry contains no candidate content. | D9 |

## 4. Website workstream detail

### W1 — Shared model + authenticated shell

- **Deliver:** Auth guard, API client, `/me`, user/org context, top bar role switcher, role-scoped navigation disabled when no active role.
- **Accept:** Authenticated / Expired / Unauthenticated / Unavailable states follow `design/09_IMPLEMENTATION_HANDOFF.md` §3 and §8 scenario 13.
- **Do not:** Store role truth locally or invent fallback roles.

### W2 — Role management + configuration

- **Deliver:** Roles list, create Draft, config editor, Save draft, Discard draft, Publish version, version history, summary comparison.
- **Accept:** Only Active lifecycle roles can be set as active. Publishing is separate from assignment and lifecycle activation. Published versions are immutable. Draft edits are not published until Publish.
- **Prototype checks:** creation flow, draft save/discard, publish v1/v4, conflict block, version comparison, lifecycle paths.

### W3 — Active Role Workspace

- **Deliver:** Default landing, version-scoped metrics, recent evaluations, derived needs-attention, role snapshot, banners.
- **Accept:** No active role shows setup state. Unpublished changes warn that evaluations still use the latest published version. “Role switched elsewhere” requires refresh.
- **Prototype checks:** workspace load, no-evaluations, unpublished changes, stale shared context.

### W4 — Evaluation history + detail

- **Deliver:** Table with non-identifying ID, time, canonical verdict, score, confidence, config version, status; filters by version/verdict/status; detail with evidence tables and metadata.
- **Accept:** Failed is a status, not a verdict. Missing evidence is not a confirmed absence. Knockout is separate from score. Engine/rubric versions come from data.
- **Prototype checks:** filters, clear filters, insufficient evidence, failed detail, knockout detail.

### W5 — Role Intelligence

- **Deliver:** Version-scoped default, suppressed small-cohort state, explicit all-version comparison, confidence pattern labelled as proposal.
- **Accept:** Aggregates are separated by configuration version by default. No unique-candidate counts. Threshold is configurable because D10 is open.
- **Prototype checks:** version scope, suppression, cross-version comparison.

### W6 — Settings

- **Deliver:** Account/org, privacy/data copy, proposed retention/export placeholders, sign-out.
- **Accept:** Proposal controls are visibly labelled. No client secrets. Privacy language matches `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`.

### W7 — Polish & accessibility

- **Deliver:** Responsive collapse, keyboard/focus audit, dialog behaviour, reduced motion, terminology and copy review.
- **Accept:** `08_DESIGN_SYSTEM.md` accessibility checklist passes; confirmation cancel/backdrop/Escape leaves state unchanged.

## 5. Recommended first implementation slice

From `architecture/IMPLEMENTATION_ROADMAP.md`:

**Milestone M1 — Authoritative role + active-role + versioned evaluation skeleton, no web UI yet.**

Tasks: T1.1–T1.3, T2.1–T2.3, T3.1–T3.4 minimal, T4.1.

Outcome: extension can authenticate, fetch active role, submit an evaluation tied to role + config version, and backend stores a minimised immutable result.

Why first: it establishes the core invariant `Role -> Evaluation -> Result` and removes local-JD-as-authority drift before the web UI depends on it.

Then start web W1/W2/W3 only after T1.3 and T2.3 are stable.

## 6. Definition of ready

A ticket is ready when:

- The relevant decision is signed off, or the provisional/proposed value is explicitly labelled and configurable.
- The API contract exists in `architecture/DATA_AND_API_CONTRACTS.md` or an approved update.
- The design page/state is covered in `design/01`–`design/09`.
- Acceptance tests are written before implementation.
- Privacy impact is checked: no candidate identity field is introduced.

## 7. Definition of done

- State transitions are enforced by the backend, not client-only.
- Routes in `design/09_IMPLEMENTATION_HANDOFF.md` §3 pass their acceptance criteria.
- The 75 prototype regression scenarios are represented in automated or documented test cases.
- Accessibility checklist passes.
- No candidate identity data is rendered, persisted, logged, or analysed.
- Visual implementation matches `design/07_VISUAL_DESIGN_DIRECTION.md` and `design/08_DESIGN_SYSTEM.md`.
- Open decisions are either confirmed or still visibly labelled as proposals/future.
- No production change is made from this planning folder itself.
