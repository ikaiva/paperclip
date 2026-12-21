# Decision & Sign-off Register

**Status:** Awaiting owner decisions.  
**Purpose:** Freeze the design baseline and resolve only the decisions that require product, legal, security, or infrastructure input.  
**Sources:** `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`, `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`, `design/09_IMPLEMENTATION_HANDOFF.md`.

## 1. How to use this register

- **Open** means a human owner must decide; engineering should not silently choose.
- **Provisional** means a default may be used temporarily, but must remain labelled and configurable.
- **Proposed** means not a product commitment; prototype usage does not imply approval.
- A decision is signed off only when the owner, date, and resulting value are recorded below.
- Per `design/09_IMPLEMENTATION_HANDOFF.md`, do not block the authenticated shell/workspace build on open decisions if they are isolated behind clear labels and configurable values.

## 2. Decision register D1–D10

| ID | Decision | Status | Provisional / recommended value | Blocks | Sign-off needed | Owner role |
|---|---|---|---|---|---|---|
| D1 | Canonical master-spec filename | Open | Adopt `MASTER_SPEC.md` as canonical; confirm whether `PAPERCLIP_MASTER_SPEC.md` should be retired or aliased. | G0, all audit references | Confirm canonical filename and governance owner. | Product / repo governance |
| D2 | Managed identity provider and tenant model | Open | No provider selected. Single-tenant-per-org is assumption A5. | T1.3, T5.1, T4.1 | Choose IdP, tenant/org mapping, token claims, web/extension auth flow. | Security / IT / Product |
| D3 | Legal basis, notice/consent, DPDP/jurisdiction obligations | Open | No default. | Production evaluation processing, privacy copy, release | Confirm lawful basis, recruiter/candidate notice, cross-jurisdiction scope. | Legal / Privacy |
| D4 | Retention period | Open — provisional default exists | 12 months, pending validation. | T3.5, T6.2, settings copy | Confirm retention duration, deletion workflow, backup behaviour. | Legal / Product |
| D5 | Gemini DPA, region, retention/training settings | Open | No default. | Production provider adapter and go-live | Confirm DPA terms, data residency, training opt-out, provider retention. | Legal / Procurement / Security |
| D6 | Dev-only BYOK | Open | Non-production only behind `PAPERCLIP_ALLOW_BYOK=true`; never in production. | Secret strategy, M3 | Confirm whether dev-only BYOK is allowed at all and what guardrails apply. | Security / Product |
| D7 | Scoring-weight calibration and acceptance threshold | Open — provisional weights exist | Skills 35%, Experience 30%, Technical depth/evidence 20%, Role-specific 15%. | T3.2 release, scoring tests | Confirm calibration method, validation dataset/threshold, and confidence labels. | Product / Data / Engineering |
| D8 | Boolean search generation in v1 scope | Open | Treat as utility endpoint; not core web v1. | API/UI scope | Confirm whether it appears in extension, web, both, or later. | Product |
| D9 | Hosting, secret management, log platform | Open | No default. | T1.1, T6.3, deployment | Confirm environment model, secret manager, logging/metrics platform. | Engineering / IT |
| D10 | Minimum aggregate cohort threshold | Open — proposed value in use | ≥10 completed evaluations; prototype uses 10. | T5.3, T6.2 | Confirm threshold and treatment of sparse buckets. | Privacy / Product |

## 3. Confirmed rules — do not reopen

These are settled by `MASTER_SPEC.md` and `architecture/`. They are not open decisions:

- Only roles with **Active lifecycle** may be set as the global active role.
- A published configuration is required before evaluations can run, **not** before assignment.
- Creating a role creates a **Draft**; it does not activate the lifecycle or assign the active role.
- **Activate lifecycle** (Draft → Active) and **set as active** (global assignment) are separate actions.
- Pausing or archiving the active role clears the assignment; no replacement role is auto-selected.
- Restore returns a Paused/Archived role to **Draft** by default; activation to Active is separate. Direct explicit reactivation to Active is also allowed.
- Published configuration versions are immutable; evaluations stay pinned to their original version and are never recalculated.
- Verdicts are Strong Match, Match, Partial Match, Not Recommended, Insufficient Evidence.
- `Failed` is an evaluation status, not a verdict; no score or verdict is fabricated.
- Missing evidence is not a confirmed absence; Unknown is not Failed.
- Knockout rules are separate from weighted score.
- No candidate identity/profile persistence, logs, analytics, or unique-candidate counts.
- Cross-version comparisons must be explicitly labelled; aggregates are version-separated by default.

## 4. Assumptions to validate A1–A7

| ID | Assumption | Validation method | Status | If false |
|---|---|---|---|---|
| A1 | No production DB/data exists to migrate | Confirm deployments/environments | Not started | Add data migration plan. |
| A2 | Gemini can produce schema-valid JSON most of the time | Spike + contract tests | Not started | Add repair/retry/fallback strategy. |
| A3 | Naukri/LinkedIn DOM selectors will drift frequently | Monitor fixtures and real pages | Not started | Add selector versioning/maintenance plan. |
| A4 | Extension host permissions can be narrowed without breaking workflows | Test on real pages | Not started | Stage permission minimisation. |
| A5 | Single-tenant-per-org model is sufficient for v1 | Product confirmation + auth design | Not started | Adjust user-org membership model. |
| A6 | Synchronous evaluation latency is acceptable | Latency measurement | Not started | Add async job/polling. |
| A7 | Minimised evidence summaries avoid re-identification in most cases | Privacy review/red-team | Not started | Stricter templating/suppression. |

## 5. Provisional or proposed values to keep labelled

| Item | Current value used in design/prototype | Label | Where to label |
|---|---|---|---|
| Retention period | 12 months | Provisional | Settings/privacy copy, retention job config. |
| Scoring weights | 35 / 30 / 20 / 15 | Provisional | Backend rubric version, implementation notes. |
| Cohort suppression | ≥10 completed evaluations | Proposed | Intelligence empty/suppressed state, config value. |
| Confidence scale | High / Medium / Low / Unknown | Proposed | Evaluation detail and history labels. |
| Field-level version diff | Not implemented; summary comparison only | Proposed | Configuration comparison panel. |
| Boolean search generation | Utility endpoint only | Provisional scope | API/UI scope planning. |
| Mobile navigation beyond ≤900px collapse | Narrow nav treatment | Future | Responsive polish ticket. |
| Auth provider/session behaviour | Prototype simulates four states | Open D2 | Sign-in and account UI until confirmed. |

## 6. Design sign-off checklist

Mark only after stakeholder review.

- [ ] Accept `design/01_EXPERIENCE_ARCHITECTURE.md` through `design/09_IMPLEMENTATION_HANDOFF.md` as the website design v1 baseline.
- [ ] Accept `design/prototype/` as a behavioural reference only, with fictional data and no production coupling.
- [ ] Accept the 75-check validation record in `design/06A_PROTOTYPE_VALIDATION.md` as the minimum regression set.
- [ ] Freeze terminology: role, active role, configuration version, evaluation, verdict, confidence, mandatory requirement, preferred requirement, evidence status, knockout rule, missing evidence, insufficient evidence, role intelligence.
- [ ] Accept route checklist in `design/09_IMPLEMENTATION_HANDOFF.md` §3.
- [ ] Accept confirmed state model in `design/09_IMPLEMENTATION_HANDOFF.md` §4.
- [ ] Accept that proposals/provisionals remain visibly labelled until decided.
- [ ] Accept brand tokens, IBM Plex Sans/Mono usage, and copied prototype assets as reference only.
- [ ] Confirm no production backend/API/DB/extension/auth/deployment/dependency/brand asset was modified in the design phase.

## 7. Sign-off record

| Role | Name | Date | Scope approved | Notes |
|---|---|---|---|---|
| Product owner |  |  | Design baseline; D1, D7, D8, D10 |  |
| Legal / Privacy |  |  | D3, D4, A7; retention and privacy copy |  |
| Security / IT |  |  | D2, D5, D6, D9 |  |
| Engineering lead |  |  | Feasibility, gates G1–G5 |  |
| Design owner |  |  | Website v1 design freeze |  |

## 8. Release gates

| Gate | Criteria | Evidence |
|---|---|---|
| Decisions signed | D1–D10 decided or explicitly proceeding with labelled provisional/proposed values. | This register filled and dated. |
| Backend invariants | Role lifecycle, immutable versions, active assignment, deterministic scoring, privacy allowlist pass tests. | T6.1 CI report. |
| Privacy/security | No forbidden candidate fields persisted/logged; secrets managed; IdP and org isolation verified. | T6.2 review report. |
| Web parity | Web and extension resolve the same active role/version; prototype regression scenarios pass against real APIs. | E2E/contract test report. |
| Observability | Request/evaluation failures observable without PII. | Dashboards, alerts, runbooks. |
| Design acceptance | Accessibility, terminology, and visual review pass. | Design checklist and screenshots. |
