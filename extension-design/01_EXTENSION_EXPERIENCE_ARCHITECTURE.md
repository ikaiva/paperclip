# 01 Extension Experience Architecture

**Status:** Design-only specification (no production implementation).  
**Folder scope:** `extension-design/` only.  
**Canonical sources:** `MASTER_SPEC.md` (2.1, 9-10, 12), `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`, `architecture/DATA_AND_API_CONTRACTS.md`, `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`, `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `design/08_DESIGN_SYSTEM.md`.

## 1. Purpose

Define how the redesigned Paperclip Chrome extension fits into the canonical product: a lightweight, in-context evaluation surface that uses the backend as the source of truth for identity, active role, role configuration version, evaluation execution, and evaluation history.

The extension exists to help a recruiter decide whether to invest more time in a candidate, in the moment where they are already reviewing candidates.

## 2. Non-goals

- No role creation/editing/publishing workflow (web owns this).
- No local JD, local scoring rubric, or local "configuration" ownership.
- No candidate database, pipeline, notes, outreach, ATS/CRM behavior.
- No autonomous hiring decision.
- No candidate identity persistence (no name/email/phone/photo/profile URL/platform candidate ID/CV/raw profile stored).
- No silent role selection, silent reassessment, or fabricated result on failure.
- No production Gemini API key in extension storage; no BYOK UI in production (D6).
- No new broad host permissions beyond supported recruiter platforms plus Paperclip web/API origins.

## 3. Working model

| Concern | Owner | Extension behavior |
|---|---|---|
| Authentication/session | Backend + managed IdP (D2) | Reads auth state; prompts re-auth; never stores secrets beyond allowed session/token mechanism. |
| Global active role | Backend (`ActiveRoleAssignment`) | Retrieves and displays; never creates/edits/switches role config locally. |
| Role configuration version | Backend (`RoleConfigurationVersion`) | Sends `roleId` + `configurationVersionId` (latest published for active role, as resolved by backend contract); displays pinned version in results. |
| Evaluation/profile audit execution | Backend evaluation service/provider adapter | Sends transient, minimised candidate payload; renders structured response. |
| Evaluation history / role intelligence | Web + backend | Extension links to web; does not implement analytics/history workspace. |
| Candidate data | Transient runtime only | Extract, normalize, submit, discard. No logs/analytics payloads containing candidate data. |

## 4. Backend connection

### 4.1 Contract alignment (target)

Use `/api/v1` contracts from `architecture/DATA_AND_API_CONTRACTS.md`.

| User action | API (target) | Notes |
|---|---|---|
| Open popup / check context | `GET /api/v1/me`, `GET /api/v1/active-role` | Parallel; 200/204/no-active-role code handled explicitly. |
| Evaluate candidate card | `POST /api/v1/evaluations` | `Idempotency-Key` required; includes `roleId`, `configurationVersionId`, `platformContext`, minimised `candidatePayload`. |
| Run profile audit | `POST /api/v1/profile-audits` | Same idempotency/minimisation rules. |
| Refresh after role switch | `GET /api/v1/active-role` (+ optional role/config summary) | User-triggered "Refresh shared context". |
| Open web workspace | Deep link to web app active-role route | No local role state mutation. |

### 4.2 Request rules

- Auth: Bearer token from managed IdP flow (D2). Missing/expired token => explicit auth state.
- Payload allowlist only. Forbidden fields rejected by backend (`evaluation.invalid_payload`): name, email, phone, photo, profile URL, platform candidate ID, raw profile/CV text, identity mappings.
- Idempotency-Key per user-initiated evaluation action (prevents duplicate request on retry/double click).
- Do not echo candidate payload in errors/toasts/logs.
- Treat all candidate text as untrusted input (prompt-injection hardening is backend responsibility; extension must not add unsafe prompt composition).

### 4.3 Legacy migration context

Current code uses legacy endpoints (`/api/evaluate`, `/api/analyze-profile`, `/api/evaluate/linkedin-recruiter`) and sends local JD/API key. Redesign removes this. Legacy adapters may exist only during migration; production extension targets v1 (see DATA_AND_API_CONTRACTS.md 3.6).

## 5. Shared model

Canonical terms used identically in extension and web:

| Term | Meaning in extension UI |
|---|---|
| Role | The hiring role definition owned by backend. |
| Active role | The one global recruiter-selected active role used everywhere. |
| Configuration version | Immutable published role configuration (`vN`) used for an evaluation. |
| Evaluation | Candidate-card assessment against active role + config version. |
| Profile audit | Deeper profile assessment against active role + config version. |
| Verdict | `Strong Match`, `Match`, `Partial Match`, `Not Recommended`, `Insufficient Evidence`. |
| Confidence | `High`, `Medium`, `Low`, `Unknown` [Proposal]. |
| Mandatory requirement | Must-have; can trigger knockout when configured. |
| Preferred requirement | Contributes to suitability; never silently mandatory. |
| Evidence status | `Supported`, `Partially supported`, `Missing evidence`, `Contradicted`. |
| Knockout rule | Explicit mandatory-condition failure rule. |
| Missing evidence | Not found in provided input; not a confirmed absence. |
| Insufficient evidence | Explicit outcome when evidence is too limited to judge safely. |
| Role intelligence | Version-aware aggregate patterns (web destination; extension only links). |
| Failed | Processing/status state; never a verdict. |

## 6. Platform identification

| Platform | Detection | Supported surfaces | Primary action |
|---|---|---|---|
| Naukri Resdex / recruiter search | Existing content-script URL/page patterns (`naukri.com`) | Candidate cards, profile/audit context where extractable | Card evaluation; profile audit when profile context available. |
| LinkedIn Recruiter | `linkedin.com` recruiter URL patterns | Profile pane/page where extractable | Profile audit / evaluation from visible profile data. |
| Paperclip web app | App origin (D2/D9) | Optional context handoff | No extraction; open relevant workspace. |
| Unsupported page | Any other URL | Popup only | Show unsupported-platform state; offer open web workspace. |

Platform identification is local and deterministic. It does not grant data access beyond declared host permissions.

## 7. Step-by-step flows

### 7.1 Popup open

1. Popup loads shell (no candidate data shown).
2. Read local UI prefs only (non-sensitive; e.g., dismissed hint) — no API key, no JD.
3. Parallel requests: `GET /me`, `GET /active-role`.
4. Resolve auth state: `Authenticated` / `Expired` / `Unauthenticated` / `Unavailable`.
5. Resolve active role state: `Loaded` / `No active role` / `Unavailable`.
6. Resolve platform context from active tab.
7. Render state matrix (Section 8): role card, context strip, primary action, banners.
8. If authenticated and role active: enable context action when platform supported; otherwise show explicit unavailable/unsupported message.

### 7.2 Card evaluation (Naukri)

1. User clicks "Evaluate visible candidates" (popup) or per-card trigger (in-page) — action label defined in UI specs.
2. Extension checks auth + active role + platform + extraction readiness.
3. Content script extracts minimised card fields from selected/visible cards (transient).
4. Extension builds allowlisted payload; generates Idempotency-Key per card/action.
5. UI enters `Requested` then `Processing` (per card/batch).
6. Background/service worker calls `POST /api/v1/evaluations`.
7. On `Completed`: render verdict, score, confidence, key reasons, evidence gaps, config version.
8. On `Insufficient Evidence` verdict: render as explicit completed outcome (not failure).
9. On `Failed`/provider error/timeout: render `Failed` status with safe error and retry; no score/verdict fabricated.
10. Discard transient candidate payload after response/terminal error.

### 7.3 Profile audit on Naukri

1. User opens supported Naukri profile context and clicks "Run profile audit".
2. Same prechecks as 7.2.
3. Extract structured/minimised profile evidence (no raw CV/profile persistence; no identity fields).
4. `POST /api/v1/profile-audits` with Idempotency-Key.
5. Show `Requested/Processing`.
6. On completion: render structured audit sections (evidence supported, missing evidence, inconsistencies/questions for verification, recommended interview questions) with verdict/confidence/version.
7. On failure/incomplete data: explicit state; no accusation language.

### 7.4 LinkedIn Recruiter audit

1. User on LinkedIn Recruiter profile page clicks extension trigger.
2. Platform detector confirms supported LinkedIn URL pattern; otherwise unsupported.
3. Prechecks (auth/role/config).
4. Extract visible structured profile fields only; ignore/contact fields not needed and never send identity fields.
5. `POST /api/v1/profile-audits` (or evaluation endpoint per final contract) with platformContext `linkedin`.
6. Render same result model and state rules as Naukri audit; platform label shown as LinkedIn Recruiter.
7. If extraction incomplete, return/Render `Incomplete data` with specific missing-input categories (no guessing).

### 7.5 On-page trigger

1. Content script mounts lightweight trigger only on supported pages.
2. Trigger shows passive availability (icon/button) without scraping until user action.
3. On click, open in-page panel/modal anchored to action; run selected flow.
4. Trigger reflects disabled reason when no auth/no active role/unsupported context (non-blocking, explainable).
5. Trigger never obscures critical platform controls; keyboard accessible and dismissible.

### 7.6 Navigation to web

1. "Open in web app" / "Manage role" / "View evaluation history" links open web app in new tab.
2. Deep link target:
   - active role workspace when role exists;
   - explicit no-active-role/setup route when none exists.
3. No role mutation occurs from navigation.
4. After user changes role/config in web, extension shows "Role changed elsewhere / refresh needed" only when detected via assignment version mismatch or explicit refresh action; user clicks "Refresh shared context".

## 8. State matrix

| Dimension | States | Primary UI treatment |
|---|---|---|
| Auth | Authenticated / Expired / Unauthenticated / Unavailable | Banner + primary action: Sign in / Re-authenticate / Retry. Block evaluation actions. |
| Active role | Loaded / No active role / Loading / Unavailable | Role card or explicit empty state with "Open web app to create/activate role". |
| Config version | Current published / Missing-unusable (no published config) / Unknown loading | Show `vN` when known; block evaluation if no usable published config. |
| Platform | Supported-Naukri / Supported-LinkedIn / Unsupported / Unknown | Context strip; enable only supported actions. |
| Evaluation | Idle / Requested / Processing / Completed / Failed / Cancelled (if supported) | Progress, result, or safe failure. |
| Profile audit | Idle / Requested / Processing / Completed / Failed / Incomplete data | Same as evaluation; incomplete data is explicit. |
| Role switch | Current / Changed elsewhere | Banner: "Active role changed elsewhere. Refresh shared context." |
| Provider | Available / Unavailable / Rate limited | Error banner; no fabricated result; retry when safe. |
| Data completeness | Sufficient / Incomplete / Insufficient evidence | Incomplete = missing inputs; Insufficient evidence = completed verdict/result state. |
| Duplicate/idempotency | New / Duplicate request prevented | Disable submit while in-flight; same Idempotency-Key on retry of same action. |
| Role lifecycle | Active / Draft / Paused / Archived | Only Active usable. Paused/archived => no active role or unusable; history link to web. |

## 9. Exceptional behaviors

- **No active role:** block evaluation; show explicit CTA to web to create/activate role.
- **Role switched elsewhere:** show stale-context warning; require "Refresh shared context" before new evaluation.
- **Role edited during evaluation:** evaluation remains pinned to captured config version; UI shows version used.
- **Duplicate request:** in-flight guard + Idempotency-Key; backend duplicate returns same result/conflict safely.
- **Incomplete candidate data:** run only if minimum payload present; otherwise show "Incomplete data" with missing fields/categories.
- **AI provider failure:** show `Failed` status, safe message, retry; never fabricate score/verdict.
- **Configuration conflict:** show conflict banner; refresh role/config; do not overwrite silently.
- **Archived/paused role:** no new evaluations; preserve access to web history.
- **Expired authentication:** prompt re-auth; preserve no candidate data.

## 10. Permission and privacy constraints

### 10.1 Permissions (target)

- Remove broad `<all_urls>` and unnecessary localhost permission from production manifest.
- Host permissions limited to supported platforms (Naukri, LinkedIn Recruiter) and Paperclip API/web origins as required.
- Use least-privilege optional permissions where feasible [Open decision D? / implementation detail].
- No permission for reading all sites.

### 10.2 Privacy

- No candidate identity fields persisted or logged.
- No raw CV/profile text stored.
- No identity DB via logs/analytics/prompts/metadata.
- Candidate payload is transient in memory; discarded after use.
- Gemini key server-side in production; dev-only BYOK only if approved (D6) and never stored server-side/logged.
- Analytics/telemetry (if any) limited to non-candidate operational events.

## 11. Relationship to website

- Website is the full workspace for role management, config versioning, evaluation history, role intelligence, and settings.
- Extension is the in-context execution/preview surface.
- Both use same terms and same backend truth.
- Extension links to web for: create/activate role, edit config, view full history, compare versions, role intelligence, account/data controls.
- When extension cannot safely act, it explains why and hands off to web.

## 12. Open decisions / proposals affecting extension

- [Open decision D2] Managed identity provider and token model for extension.
- [Open decision D3] Legal basis/notice/consent copy requirements.
- [Open decision D4] Retention period (12-month default provisional).
- [Open decision D5] Gemini data-processing terms/region/training settings.
- [Open decision D6] Dev-only BYOK in non-production builds.
- [Open decision D8] Boolean search generation scope in extension/web.
- [Open decision D9] Production hosting/origins affect CORS/manifest host permissions.
- [Proposal] Confidence scale `High/Medium/Low/Unknown`.
- [Proposal] Small-cohort suppression `>=10` for any aggregate shown/linked.
- [Proposal] Async evaluation job/polling if latency unacceptable (A6).
- [Proposal] Minimum payload completeness threshold before calling backend (implementation calibration).
