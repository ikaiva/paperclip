# Definitive System Architecture

**Status:** Authoritative target architecture blueprint for Paperclip. Documentation only; no implementation performed.

## 1. Architectural stance

- **Style:** modular monolith (single deployable .NET 10 API) with strict internal module boundaries.
- **Why:** current repo is a small stateless prototype; spec requires one authoritative backend, strong consistency for active-role/config-version/evaluation linkage, and low operational overhead. Microservices rejected (no demonstrated scale/team boundary need).
- **Authoritative state:** PostgreSQL + API domain rules. Extension/web are clients.

## 2. Component architecture

```mermaid
flowchart TB
  subgraph Clients
    EXT[Chrome Extension MV3\nNaukri / LinkedIn content + popup]
    WEB[React + TypeScript Web App]
  end
  subgraph Backend[Paperclip API - Modular Monolith]
    APIG[Versioned API /api/v1]
    AUTHZ[AuthZ + Org Context]
    ROLE[Roles + Config Versions]
    ACTIVE[Active Role Assignment]
    EVAL[Evaluation Orchestration]
    SCORE[Deterministic Rubric/Knockout/Confidence]
    PROF[Profile Audit]
    STORE[Evaluation Store + History]
    INTEL[Role Intelligence]
    RET[Retention/Deletion]
    AUD[Audit Events]
    GEM[Gemini Provider Adapter]
  end
  IDP[Managed Identity Provider OIDC]
  DB[(PostgreSQL)]
  SECRET[Secret Manager / Env Secrets]
  GEMAPI[Gemini API]

  EXT -->|Bearer JWT + JSON| APIG
  WEB -->|Bearer JWT + JSON| APIG
  APIG --> AUTHZ
  AUTHZ --> IDP
  ROLE --> DB
  ACTIVE --> DB
  STORE --> DB
  INTEL --> DB
  RET --> DB
  AUD --> DB
  EVAL --> ROLE
  EVAL --> ACTIVE
  EVAL --> PROF
  EVAL --> GEM
  GEM --> GEMAPI
  GEM --> SECRET
  EVAL --> SCORE
  SCORE --> STORE
  PROF --> SCORE
  RET --> STORE
```

## 3. Module boundaries

| Module | Responsibility | Owns |
|---|---|---|
| AuthZ | JWT validation, user resolution, org membership, permissions | user context |
| Organisations/Users | tenant/user records | Organisation, User |
| Roles | role CRUD, lifecycle transitions | Role |
| RoleConfigurations | draft/publish immutable versions | RoleConfigurationVersion |
| ActiveRoleAssignments | one active role per user | ActiveRoleAssignment |
| Evaluations | request validation, idempotency, state machine, orchestration | Evaluation lifecycle |
| ProfileAnalysis | profile extraction normalization contract, audit-specific flow | profile-audit orchestration |
| Scoring | deterministic rubric, knockout, confidence, verdict, insufficient-evidence | scoring decisions |
| Provider.Gemini | LLM calls, schema-constrained parsing, provider version | external AI interaction |
| EvaluationStore/History | minimised persistence, history queries | Evaluation records |
| Intelligence | version-aware aggregates | read models |
| Retention | expiry deletion, deletion events | retention jobs |
| Audit | operational audit events | AuditEvent/DeletionEvent |

Dependency rule: modules depend inward on domain contracts; Provider.Gemini implements `IEvaluationProvider`; no module reads another module's tables directly except through shared DB ownership conventions in same monolith.

## 4. Domain behaviour

### 4.1 Role lifecycle
- States: Draft, Active, Paused, Archived.
- Allowed: Draft->Active; Active->Paused|Archived; Paused->Active|Archived; Archived->Draft|Active (explicit restore/reactivate policy; default restore to Draft, explicit activate).
- Invariants: only Active can be active assignment; pause/archive clears assignment; create does not activate.

### 4.2 Configuration versioning
- Draft/proposed changes edited in mutable draft payload.
- Publish creates next immutable `RoleConfigurationVersion` (version_number+1, status Published, previous Published -> Superseded).
- Evaluation stores `configuration_version_id`; reads never use "latest" for historical records.

### 4.3 Active role
- Unique per user. `PUT /active-role` validates role Active and same org.
- Extension/web read on startup/focus; cache by `assignment_version`.

### 4.4 Evaluation pipeline (authoritative)

```mermaid
flowchart LR
  A[1. Receive transient payload] --> B[2. AuthZ/org/role/version validation]
  B --> C[3. Input minimisation/forbidden-field rejection]
  C --> D[4. Evidence extraction/normalisation]
  D --> E[5. LLM structured assessment]
  E --> F[6. Schema validation]
  F --> G[7. Deterministic scoring]
  G --> H[8. Knockout/confidence/verdict rules]
  H --> I[9. Result minimisation]
  I --> J[10. Persist evaluation record]
  J --> K[11. Return safe result]
```

AI used in steps 4/5 only for extraction/assessment proposals. Deterministic code owns 3,6,7,8,9,10.

## 5. Evaluation contracts and states

- States: Requested, Processing, Completed, Failed, Cancelled.
- Sync API may return Completed/Failed in one request; state model still persisted.
- Idempotency-Key + input fingerprint prevents duplicate records on retry.
- Provider timeout/error => Failed (or explicit provider_unavailable) with safe message; no fabricated result.

## 6. Extension architecture

- **Background service worker:** auth token acquisition/refresh coordination, API proxy, active-role cache refresh, alarm-based polling only when needed.
- **Popup:** active role summary, auth state, open web workspace, manual "evaluate cards" / "audit profile" actions; no role editing.
- **Content script:** platform detection (Naukri/LinkedIn), DOM extraction, in-page badge/modal rendering, transient payload assembly.
- **Storage:** only non-authoritative cache (`activeRoleSummary`, `assignmentVersion`, UI prefs). No candidate profiles, no evaluation history store.
- **Data flow:** content script -> background -> `/api/v1/*` -> render result. Raw candidate data stays in memory until request completes.

## 7. Web application architecture

- **Stack:** React + TypeScript + router + typed API client + server-state cache (TanStack Query or equivalent).
- **Routes (functional):** `/` (active role), `/roles`, `/roles/new`, `/roles/:id`, `/roles/:id/config`, `/roles/:id/history`, `/roles/:id/intelligence`, `/settings/account`, `/settings/privacy`.
- **State ownership:** server state authoritative; local UI state only for forms/filters.
- **Guards:** auth required; no-active-role route guard redirects to explicit activation/create flow.

## 8. Deployment (initial)

- Single API container + managed PostgreSQL + static web hosting/CDN + extension package.
- Background retention job runs as hosted service/cron in same codebase.
- Environments: dev/stage/prod; separate DB and IdP tenants/clients.

## 9. Observability

- Structured logs: traceId, requestId, userId (internal), orgId, roleId, evaluationId, configVersionId, eventType, latency, outcome.
- Metrics: request count/latency/error rate by endpoint, evaluation success/failure/provider timeout, retention deletions.
- Traces: API request -> provider call -> DB persist.
- Never log candidate payload fields.

## 10. Legacy compatibility

- Keep existing `/api/*` endpoints as adapters behind feature flag during migration.
- Existing extension can continue against adapters while v1 is rolled out.
- Remove legacy endpoints after migration telemetry confirms no callers.

## 11. Non-goals / exclusions

- No ATS/CRM/pipeline/candidate DB.
- No autonomous hiring decisions.
- No candidate identity persistence.
- No microservices/k8s requirement for v1.
