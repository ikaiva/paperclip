# 06 Extension Implementation Handoff

**Status:** Sequencing document for production extension work. The E1–E7 sequence below has since been **implemented mock-backed** in `../Naukri_Automation/naukri-extension/` (see `../Naukri_Automation/naukri-extension/README.md`); this file remains the acceptance reference and the checklist for converting the mock seam to the live `/api/v1` client. It does not modify backend, API, database, auth, deployment, dependencies, or brand assets.  
**Inputs:** `01`–`04` (design specs), `05` (validation record), `architecture/DATA_AND_API_CONTRACTS.md`, `architecture/IMPLEMENTATION_BLUEPRINT.md` (M5), `implementation-plan/BUILD_BACKLOG.md` (T4.1–T4.3, gates G0–G5), `design/08_DESIGN_SYSTEM.md`.

## 1a. Implementation status (2026-12-19)

| Step | Status | Where | Evidence |
|---|---|---|---|
| E1 Session + shared context | Implemented (mock) | `api.js`, `popup.js`, `content.js` (`fetchContext`) | auth/role state machine, staleness + `Refresh shared context` covered by 146 + 88 checks |
| E2 Popup shell | Implemented (mock) | `popup.html/css/js` | no local JD/key; backend-authority settings copy asserted |
| E3 Card evaluation | Implemented (mock) | `content.js` (`runCardEvaluation`), `api.js` (`evaluateCards`) | canonical badges, `Failed (status)` never a verdict, idempotency at seam |
| E4 Profile audit | Implemented (mock) | `content.js` (audit modal), `api.js` (`profileAudit`) | all modal states, evidence tables, privacy lines, missing ≠ absence |
| E5 In-page surfaces + permissions | Surfaces implemented; **permissions unchanged** | `content.js/css`, `manifest.json` | unsupported/unknown pages get reason + web link; narrowing remains `[Proposal — security review]` |
| E6 Exceptional states | Implemented (mock) | both surfaces | provider/failed/incomplete/auth/role/config/stale states with exact `04` copy |
| E7 Hardening + legacy removal | Implemented | `content.js`, `popup.js`, `background.js` | Escape/focus trap/aria-live; legacy endpoints, BYOK header, legacy message actions removed (0 matches) |
| Test port | Done — exceeded | `tests/validate.js` (146), `tests/validate-content.js` (88) | **234 checks**, all passing; supersedes the 84-check minimum |

Remaining before production: live `/api/v1` client behind the seam (needs G1–G3), owner decisions D2/D5/D6/D8, security review of host permissions, and backend contract fields for the audit-only sections listed in the README.

## 1. Relationship to existing planning

`implementation-plan/BUILD_BACKLOG.md` covers the website workstream and lists extension work only as an upstream dependency (T4.1–T4.3). This file is the extension-side counterpart: it turns the completed extension design phase into a build sequence. Engineering tickets should be created from both, not instead of them.

## 2. Gates the extension cannot bypass

| Gate | What the extension needs from it |
|---|---|
| G0 Decisions & baseline | D2 (identity provider/token flow), D5 (provider terms), D6 (BYOK stance — production default is no BYOK), D8 (evaluation scope) |
| G1 Backend foundation | `/api/v1/me` and session validation; org isolation derived from token |
| G2 Role authority | `GET/PUT/DELETE /api/v1/active-role` with `assignmentVersion`; lifecycle rules enforced server-side |
| G3 Evaluation core | `POST /api/v1/evaluations` and `/api/v1/profile-audits` with `Idempotency-Key`, payload allowlist, immutable minimised records |

Until these exist, the extension must not ship local-JD, local-key, or local-role behaviour as a stopgap — that is the drift this redesign removes.

## 3. Build sequence

### E1 — Session and shared context
- **Deliver:** `GET /me` + `GET /active-role` fetch layer, auth state machine (Authenticated / Expired / Unauthenticated / Unavailable), active-role cache with explicit staleness, role-switch detection requiring `Refresh shared context`.
- **Accept:** Exactly one authoritative active role or an explicit no-active-role state; no fallback role is ever chosen locally; expired/unavailable never silently continue.
- **Simulator coverage:** checks in `05` §3, §4.

### E2 — Popup shell
- **Deliver:** Header with approved artwork, active-role card (title, `Configuration vN`, published date), context strip (platform, page, auth, data presence), settings panel, privacy footer.
- **Accept:** No local JD field, no local Gemini key input, no role create/edit controls; settings state backend authority and server-side key handling.
- **Simulator coverage:** `05` §1, §2.

### E3 — Card evaluation
- **Deliver:** `Evaluate N candidate cards` action → `POST /api/v1/evaluations` with `Idempotency-Key`, `roleId`, `configurationVersionId`, minimised payload; badge rendering; popup results summary.
- **Accept:** Canonical verdict labels only; failed/provider failure produce no score, verdict, or badge; summary pinned to the configuration version and marked “not recalculated”; duplicate requests return the existing minimised result.
- **Simulator coverage:** `05` §6.

### E4 — Profile audit (Naukri + LinkedIn Recruiter)
- **Deliver:** Floating trigger and popup action → `POST /api/v1/profile-audits`; audit modal with loading/completed/failed/error/incomplete/auth-required states; evidence tables; copy and deep-link to web.
- **Accept:** Missing evidence shown as `Missing evidence`, never as absence; knockout separate from score; confidence labelled `[Proposal]`; no identity fields in request beyond the allowlist, response, or logs.
- **Simulator coverage:** `05` §7.

### E5 — In-page surfaces and permissions
- **Deliver:** Card badge, floating trigger, unsupported/unknown page states; host permissions narrowed to supported recruiter platforms plus Paperclip web/API origins `[Proposal — pending owner approval]`.
- **Accept:** Unsupported pages show a reason and `Open web app`, never a dead control; permission change is reviewed as a security-impacting change before shipping.
- **Simulator coverage:** `05` §5.

### E6 — Exceptional states
- **Deliver:** Provider failure, incomplete evidence, duplicate/idempotency protection, unusable (paused/archived) active role, configuration conflict, no-active-role.
- **Accept:** Every state has explicit copy from `04_STATES_AND_COPY.md` and a recovery action; no state fabricates a result; no state auto-switches role.
- **Simulator coverage:** `05` §4, §6, §7.

### E7 — Hardening, accessibility, and legacy removal
- **Deliver:** Keyboard/focus/escape behaviour, reduced motion, screen-reader announcements for async results, legacy endpoint removal (`/api/evaluate`, `/api/analyze-profile`, `/api/evaluate/linkedin-recruiter`) once v1 adapters exist, privacy verification.
- **Accept:** Accessibility checklist from `design/08_DESIGN_SYSTEM.md` passes; automated privacy test asserts no forbidden candidate field is sent, stored, or logged; legacy paths reconciled against `DATA_AND_API_CONTRACTS.md` §3.6 rather than silently deleted.
- **Simulator coverage:** `05` §1 (no production calls), §8 (identity leakage).

## 4. Definition of done (extension)

- The extension and website resolve the same active role and configuration version (cross-surface parity checks in `04_STATES_AND_COPY.md`).
- All84 simulator checks are ported to the production test suite or documented as manual cases.
- No candidate identity data is persisted, logged, or sent to analytics; transient payload only.
- All states in `04_STATES_AND_COPY.md` exist with the exact copy strings.
- Open decisions remain labelled; no proposal is presented as approved.
- Production behaviour is backend-authoritative; the extension contains no role-management system.

## 5. Out of scope

Role CRUD/publishing (web), history/intelligence workspace (web), retention jobs (backend), managed IdP implementation (platform), AI provider configuration (backend), brand asset changes.
