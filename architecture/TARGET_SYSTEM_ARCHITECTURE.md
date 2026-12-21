# Target System Architecture

**Purpose:** Proposed technical architecture that satisfies `MASTER_SPEC.md` while preserving useful existing implementation assets (Gemini integration, Naukri/LinkedIn DOM extraction, badge/modal UI patterns).

## 1. System components

```mermaid
flowchart LR
  subgraph Recruiter
    EXT[Chrome Extension MV3]
    WEB[Web App (React + TS)]
  end

  EXT -->|HTTPS JSON /api/v1| API[.NET 10 Modular Monolith API]
  WEB -->|HTTPS JSON /api/v1| API

  API --> AUTH[Managed Identity Provider (OIDC)]
  API --> DB[(PostgreSQL)]
  API --> AI[Evaluation Provider Adapter]
  AI --> GEM[Gemini API]
  API --> JOBS[Retention/Deletion Worker]
  JOBS --> DB
```

**Components (no microservices):**
- **Chrome extension:** contextual capture + result display + active-role indicator/auth state; no role authority.
- **Web application:** role workspace, config versioning UX, history, intelligence, admin/privacy controls.
- **API (modular monolith):** authoritative business rules and persistence.
- **PostgreSQL:** authoritative state (roles, versions, assignments, evaluations, audit/deletion events).
- **Managed identity provider:** authentication/token issuance.
- **Evaluation provider adapter:** Gemini behind interface; deterministic rubric validator in API.
- **Retention worker:** scheduled deletion/anonymisation enforcement (can be same deployable with background hosted service initially).

## 2. Module responsibilities (backend)

Proposed modules (names illustrative):
- `AuthZ`: token validation, user context, org membership, permissions.
- `Organisations`: org lifecycle/settings.
- `Roles`: role CRUD metadata + lifecycle transitions.
- `RoleConfigurations`: immutable published versions, draft/proposed config handling.
- `ActiveRoleAssignments`: one active role per user, assignment versioning/sync.
- `Evaluations`: request validation, orchestration, state machine, idempotency.
- `ProfileAnalysis`: deep-audit-specific prompts/normalisation (same privacy rules).
- `Scoring`: deterministic rubric/knockout/confidence/verdict validation.
- `EvaluationStore`: persistence of minimised result only.
- `History`: per-role history, version filters.
- `Intelligence`: version-aware aggregates with minimum-threshold safeguards.
- `Retention`: expiry deletion jobs and deletion events.
- `Audit`: operational audit events (no candidate data).
- `Provider.Gemini`: implements `IEvaluationProvider` (existing `GeminiService` refactored).

Existing asset mapping:
- `GeminiService` -> `Provider.Gemini` + `Scoring` extraction.
- `Program.cs` endpoints -> versioned controllers/minimal-endpoint groups by module.
- `content.js` scraping/badge/modal -> extension UI layer over new contracts.

## 3. Data ownership

| Data | Owner (authoritative) | Notes |
|---|---|---|
| User identity/auth claims | Identity provider; API stores local user reference | API never owns passwords. |
| Organisation/membership | API/DB | Org isolation enforced server-side. |
| Role + lifecycle | API/DB Roles module | Only Active roles assignable. |
| Configuration versions | API/DB RoleConfigurations | Published versions immutable. |
| Active role assignment | API/DB ActiveRoleAssignments | One per recruiter; includes assignment_version. |
| Evaluation record (minimised) | API/DB Evaluations/EvaluationStore | No candidate identity/profile fields. |
| Raw candidate/profile/CV text | None (transient memory only) | Discard after processing/retry window. |
| API keys/secrets | Secret manager/env/config store | No client-local secret as production authority. |
| Audit/deletion events | API/DB | Non-sensitive metadata only. |

## 4. Domain entities and relationships

```mermaid
erDiagram
  ORGANISATION ||--o{ USER : has
  ORGANISATION ||--o{ ROLE : owns
  USER ||--o{ ROLE : creates
  ROLE ||--o{ ROLE_CONFIGURATION_VERSION : publishes
  USER ||--o| ACTIVE_ROLE_ASSIGNMENT : has
  ROLE ||--o| ACTIVE_ROLE_ASSIGNMENT : selected_as
  ROLE ||--o{ EVALUATION : receives
  ROLE_CONFIGURATION_VERSION ||--o{ EVALUATION : captures
  ORGANISATION ||--o{ AUDIT_EVENT : records
  ORGANISATION ||--o{ DELETION_EVENT : records
```

**Entity constraints (must enforce):**
- `ACTIVE_ROLE_ASSIGNMENT.user_id` unique.
- `ROLE_CONFIGURATION_VERSION(role_id, version_number)` unique; published rows immutable (DB trigger or application guard).
- `EVALUATION` stores `role_id`, `configuration_version_id`, `engine_version`, `rubric_version`, `evaluation_status`, `retention_expiry`.
- No candidate name/email/phone/photo/URL/profile/CV/identity mapping columns anywhere.

## 5. API boundaries (versioned)

All new contracts under `/api/v1` (legacy `/api/*` kept temporarily as adapters).

- **Auth/session:** `GET /api/v1/me`, session/token exchange handled by IdP; backend validates bearer token.
- **Roles:** `POST /api/v1/roles`, `GET /api/v1/roles`, `GET /api/v1/roles/{roleId}`, lifecycle actions (`/activate`, `/pause`, `/archive`, `/restore`).
- **Configuration:** `GET /api/v1/roles/{roleId}/configuration`, `PUT /api/v1/roles/{roleId}/configuration` (draft/proposed), `POST /api/v1/roles/{roleId}/configuration/publish` (creates immutable version).
- **Active role:** `GET /api/v1/active-role`, `PUT /api/v1/active-role` (roleId), `DELETE /api/v1/active-role` (clear).
- **Evaluation:** `POST /api/v1/evaluations` (roleId + captured configVersionId + transient candidate payload + idempotency key) -> returns evaluation record/state; `GET /api/v1/evaluations/{id}`.
- **Profile audit:** `POST /api/v1/profile-audits` (same role/config linkage, transient payload).
- **History:** `GET /api/v1/roles/{roleId}/evaluations?configVersionId=&...`.
- **Intelligence:** `GET /api/v1/roles/{roleId}/intelligence?configVersionId=...` (version-separated default).
- **Retention/deletion:** admin/internal endpoints/jobs; deletion events recorded.

Contract rules:
- Versioned JSON schemas; explicit enums for role/config/eval/auth states.
- No raw candidate PII in responses except transient UI-only echoes are avoided; extension displays only assessment.
- Idempotency-Key header for evaluation/audit creation.

## 6. Authentication and authorisation

- **Authentication:** OIDC/OAuth2 managed IdP (e.g., Microsoft Entra ID / Auth0 / Cognito) issuing JWT access tokens.
- **Authorisation:** server-side policy checks by organisation membership + role permission.
- **Extension:** uses browser auth flow (launchWebAuthFlow / identity API) to obtain token; stores token securely via extension storage/session rules; sends `Authorization: Bearer`.
- **Web app:** standard SPA OIDC PKCE flow.
- **Service-to-AI:** Gemini API key stored server-side secret (not user-supplied in production). If temporary BYOK remains for dev, gate behind explicit dev-only config and never persist raw key.
- **CORS:** restricted origins (web app origin, extension origin) not `AllowAnyOrigin`.

## 7. Extension/web synchronisation

```mermaid
sequenceDiagram
  participant U as Recruiter
  participant W as Web App
  participant E as Extension
  participant A as API
  U->>W: Activate role
  W->>A: PUT /api/v1/active-role
  A-->>W: assignment_version
  E->>A: GET /api/v1/active-role (on open/tab focus)
  A-->>E: active role + config version summary
  E->>A: POST /api/v1/evaluations (Idempotency-Key)
  A-->>E: structured result (minimised, persisted ref)
```

Rules:
- API is authoritative. Extension/web cache is read-through only.
- Extension shows explicit states: no active role, expired auth, unavailable.
- If assignment version changes, extension refreshes before evaluation.

## 8. Evaluation processing lifecycle

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Processing
  Processing --> Completed
  Processing --> Failed
  Requested --> Cancelled
  Processing --> Cancelled
```

Processing steps (server-side):
1. Validate auth/org/role active state and config version.
2. Accept transient candidate payload (in-memory only).
3. Extract/normalise evidence (no identity persistence).
4. Run provider assessment (Gemini adapter) with strict schema.
5. Apply deterministic rubric/knockout/confidence validator (authoritative score/verdict rules).
6. Build minimised result (no names/URLs/raw text).
7. Persist evaluation record + audit event metadata.
8. Return result; discard transient payload.

Idempotency: same user + idempotency key + same payload hash returns same evaluation reference.

## 9. Persistence lifecycle

- **Persisted:** role/config versions, active assignment, minimised evaluation records, audit/deletion events.
- **Not persisted:** candidate profile/CV/raw prompt/raw model response/identifiers.
- **Minimisation allowlist:** only schema-defined fields (scores, verdict, requirement results, evidence summaries, confidence, versions, timestamps, metadata).
- **Logging:** structured logs with request/evaluation IDs only; redact payload fields by default.

## 10. Retention and deletion

- `retention_expiry` set on evaluation creation (default 12 months, configurable per org/policy).
- Scheduled worker deletes expired evaluations and writes `DeletionEvent` (category/time/object type/id only).
- Role/config history retained unless deletion policy requires removal; evaluations removed/expired per policy.
- Manual deletion/admin actions audited.

## 11. Error handling

- Problem-details JSON errors (`type`, `title`, `status`, `traceId`, safe `code`).
- No candidate data in errors/logs.
- Explicit states: auth expired/unauthenticated/unavailable; role missing/archived; config conflict; provider failure; insufficient evidence.
- Provider failure -> `Failed` evaluation state (or safe 502) with no fabricated result.
- Config conflict -> 409 with current version/assignment version.

## 12. Security boundaries

- Public internet -> HTTPS only.
- Browser tokens never sent to Gemini; only backend calls Gemini.
- Org isolation enforced in every query (`organisation_id` from auth context, never client-provided).
- Secrets in secret store/env; no secrets in logs.
- Strict CORS, CSRF not relevant for bearer APIs but origin restrictions applied.
- Dependency and secret scanning in CI (recommendation).

## 13. Practical migration shape

- Keep existing extension and endpoints as **legacy adapter** during migration.
- Introduce `api/v1` + DB + auth in parallel.
- Refactor `GeminiService` into provider + validator; move deterministic scoring/knockout decisions server-side.
- Build web app after role/active-role/evaluation APIs stabilize.
