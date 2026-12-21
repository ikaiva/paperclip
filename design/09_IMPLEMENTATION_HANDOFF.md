# 09 — Implementation Handoff (Website)

**Status:** Ready for web implementation planning.  
**Design phase scope:** website only. Extension design is a later phase; the web must remain consistent with the shared role/version/evidence model.  
**Date:** 2026-12-17.

## 1. What is handed off

| Deliverable | Location | Purpose |
|---|---|---|
| Experience architecture | `design/01_EXPERIENCE_ARCHITECTURE.md` | Journeys, states, actions, terminology, activation rule |
| Information architecture | `design/02_INFORMATION_ARCHITECTURE.md` | Routes, navigation, no-active-role handling |
| Page specifications | `design/03_PAGE_SPECIFICATIONS.md` | Per-page content, actions, empty/error states |
| Active Role Workspace spec | `design/04_ACTIVE_ROLE_WORKSPACE.md` | First destination detailed spec |
| Evaluation experience | `design/05_EVALUATION_EXPERIENCE.md` | Explainable result presentation rules |
| Wireframe specification | `design/06_WIREFRAME_SPECIFICATION.md` | Low-fidelity structural layouts |
| Prototype validation | `design/06A_PROTOTYPE_VALIDATION.md` | 75 passing behavioural checks, gaps |
| Visual direction | `design/07_VISUAL_DESIGN_DIRECTION.md` | Intent, principles, accessibility, scope |
| Design system | `design/08_DESIGN_SYSTEM.md` | Tokens, components, contracts, Do/Don't |
| Working prototype | `design/prototype/` | Interactive reference with fictional data |
| Architecture sources | `architecture/` | Canonical requirements, contracts, privacy, decisions |

Production backend/API/database/extension/auth/deployment/dependencies/brand assets were not modified. Nothing in `design/` should be imported directly into production build output.

## 2. Recommended implementation sequence

1. **Shared model + shell** — role lifecycle, active assignment, version identifiers, authenticated shell, no-active-role state.
2. **Role management + configuration** — create Draft, edit draft config, publish immutable version, lifecycle transitions, explicit set-active/switch, version history.
3. **Active Role Workspace** — default landing, metrics, recent evaluations, needs-attention, role snapshot, readiness banners.
4. **Evaluation history + detail** — version filters, verdict/status filters, immutable explainable detail.
5. **Role Intelligence** — version-scoped aggregates, small-cohort suppression, explicit "no data" states.
6. **Settings** — account/org context, privacy/data copy and placeholders, sign-out (real auth).
7. **Polish pass** — responsive collapse, focus/keyboard audit, reduced motion, content review against §6.

Do not build a separate "version history" page; it is part of Configuration per `02_INFORMATION_ARCHITECTURE.md`.

## 3. Route acceptance checklist

| Route | Must-haves | Acceptance |
|---|---|---|
| `/` | Workspace for active role; setup state otherwise | Opens directly into active role. No auto-select when none. |
| `/roles` | All roles, lifecycle, version, updated, active marker, actions | Set as active only for Active lifecycle; show evaluation readiness separately. |
| `/roles/new` | Minimal creation form | Saves Draft; lands on Configuration; does **not** activate. |
| `/roles/:id` | Summary + lifecycle actions | Pause/archive clears active assignment; restore is separate from activation. |
| `/roles/:id/configuration` | Draft editor, publish, version history, compare | Publish creates new immutable version; history shows author/date; comparison labelled informational. |
| `/roles/:id/evaluations` | ID, time, verdict, score, confidence, version, status; filters | No candidate identity columns. Filters by version/verdict/status. Empty state actionable. |
| `/roles/:id/evaluations/:evaluationId` | Pinned version banner, evidence tables, reasoning, metadata | Failed evaluation shows `—`, no verdict/score fabrication. Missing evidence ≠ not met. |
| `/roles/:id/intelligence` | Version scope, aggregates, suppression | Default scope = latest published version; cross-version comparison labelled. |
| `/settings/account`, `/settings/privacy` | Account/org, privacy/data controls | Proposal-only controls marked as such pending policy confirmation. |
| `/sign-in` | Authentication | Prototype simulates Authenticated / Expired / Unauthenticated / Unavailable; real app uses managed IdP. |

## 4. State model to implement

```text
Role lifecycle:   Draft -> Active -> Paused | Archived
                  Paused -> Active | Archived
                  Archived -> Draft (default restore) or Active (explicit reactivation)
                  Restore target: Draft by default; activation to Active is separate.

Active assignment: exactly one role, or none.
  - Set only when lifecycle = Active. A published configuration is required before evaluations, not before assignment.
  - Switching replaces assignment; it never auto-selects a fallback.
  - Pause/archive clears assignment; no replacement chosen.

Configuration:    published versions are immutable (v1..vN)
  - Edit -> draft/proposed changes
  - Publish -> vN+1 snapshot; existing evaluations stay pinned to their original version
  - No reassessment, no silent overwrite

Evaluation:       Completed | Failed
  - Completed -> verdict, score (or — for insufficient), confidence, evidence rows, reasoning
  - Failed -> no score/verdict; explicit failure banner
```

Full field-level contracts: `architecture/DATA_AND_API_CONTRACTS.md`.  
Confirmed vs provisional vs proposed: `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`.

## 5. Terminology (do not drift)

Use exactly: **role**, **active role**, **configuration version**, **evaluation**, **verdict**, **confidence**, **mandatory requirement**, **preferred requirement**, **evidence status** (`Supported` / `Partially supported` / `Missing evidence` / `Contradicted`), **knockout rule**, **missing evidence**, **insufficient evidence**, **role intelligence**.

Avoid: candidate ID/name columns, "score-only" summaries, "AI decision", "auto-shortlist", "re-run historical evaluations", "latest" without a version number, treating `Unknown` as a failure.

## 6. Copy and explanation rules

- Every evaluation detail states its pinned version and that it was not recalculated.
- Every state-changing confirmation names the action and its consequence (see `08_DESIGN_SYSTEM.md` §7).
- Missing evidence is reported as missing/unknown, never as absence or rejection.
- Knockout conditions are shown separately from the weighted score.
- Privacy statement: "Identity data: not retained by Paperclip." Do not add identity fields.
- Mark unresolved/proposal affordances in-product until confirmed (e.g. retention controls, field-level version diff).

## 7. Non-functional requirements

- **Accessibility:** WCAG 2.1 AA; keyboard operable; focus visible; dialogs labelled and cancellable; status in text; semantic tables.
- **Privacy/security:** no candidate identity persistence in web views; respect retention policy once confirmed; no client-side secrets; follow `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`.
- **Performance:** tables and version history should paginate/virtualise if cohorts grow; avoid client-side recomputation of historical results.
- **Consistency:** the web and extension must resolve the same active role and version from the backend; web changes to active role must be visible to the extension on next retrieval.
- **No production coupling to prototype:** `design/prototype/` is a reference only; do not import its `data.js` or inline styles into production.

## 8. Test scenarios to port from the prototype

The 75 checks in `design/06A_PROTOTYPE_VALIDATION.md` are the minimum regression set. Prioritise:

1. Create role → Draft → publish v1 → activate lifecycle (Draft → Active) → set as active → workspace.
2. Switch active role; confirm previous role is not re-selected.
3. Pause/archive active role → assignment cleared, no auto-replacement.
4. Publish v4 → confirm historical v3 evaluation still shows v3 and is not recalculated.
5. Evaluation filters by version, verdict, and status; clear filters restores all.
6. Strong Match / Match / Partial Match / Insufficient Evidence / Not Recommended / Failed detail rendering.
7. Failed evaluation shows `—` and no fabricated verdict or status-as-verdict.
8. No active role setup state; role-scoped nav unavailable.
9. New role with zero evaluations → actionable empty state.
10. Intelligence version scope; proposed cohort suppression; explicit cross-version comparison; no identity-derived counts.
11. Draft edits survive navigation; discard restores published config; only publish creates a version.
12. Config conflict blocks publish; role-switched-elsewhere banner refreshes shared context.
13. Auth states: unauthenticated, expired, unavailable; restore intended route after re-auth.
14. Confirmation cancel/backdrop/Escape leaves state unchanged.
15. Keyboard-only traversal of shell, tables, dialogs, and forms.

## 9. Open decisions before build sign-off

Track in `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md` and `07_VISUAL_DESIGN_DIRECTION.md` §12:

- Restore target is settled: Draft by default, explicit activation separate. Direct reactivation to Active remains an allowed explicit path.
- Exact cohort suppression threshold — prototype uses proposed 10; privacy/product confirmation pending.
- Retention/deletion policy and export controls — placeholders only.
- Field-level version diff UI — proposal; summary comparison confirmed.
- Confidence scale labels — proposal; real backend schema/rubric confirmation pending.
- Mobile navigation treatment beyond the ≤900px collapse — future.
- Auth provider/session behaviour — prototype simulates states only; provider/tenant decision is D2.

Do not block the shell/workspace build on these; isolate them behind clear UI labels and configurable values.

## 10. Definition of done

- All routes in §3 implemented with their acceptance criteria.
- State transitions in §4 are authoritative from the backend, not client-only.
- Prototype regression scenarios in §8 pass against the real implementation.
- Accessibility checklist in `08_DESIGN_SYSTEM.md` §8 passes.
- No candidate identity data rendered or retained by web views.
- Visual review matches `07_VISUAL_DESIGN_DIRECTION.md` and token usage matches `08_DESIGN_SYSTEM.md`.
- Open decisions either confirmed or still visibly labelled as proposals/future.
