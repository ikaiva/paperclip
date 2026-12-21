# Data and API Contracts

**Status:** Definitive target contract blueprint (documentation only).  
**Conventions:** JSON camelCase, ISO-8601 UTC timestamps, UUID/ULID IDs (decision: UUID v7 recommended for sortable IDs; provisional), versioned routes `/api/v1`.

## 1. Data model

### 1.1 Entity summary

| Entity | Purpose | Personal data? | Retention |
|---|---|---|---|
| Organisation | Tenant boundary | Business data only | While active + legal hold policy |
| User | Recruiter identity reference | Minimal (auth reference, display name/email from IdP claim may be stored for account UX; not candidate data) | While account active |
| Role | Primary hiring-role object | No candidate data | While org retains role |
| RoleConfigurationVersion | Immutable published config | No candidate data | While role retained |
| ActiveRoleAssignment | One active role per user | No candidate data | Current assignment only |
| Evaluation | Minimized assessment record | Potentially personal/re-identifiable in edge cases; no direct identifiers | 12 months provisional default |
| AuditEvent | Security/ops audit | No candidate data | Policy-defined (e.g. 24 months provisional) |
| DeletionEvent | Deletion evidence | No candidate data | Policy-defined |

### 1.2 Organisation
- **Fields:** `organisation_id PK UUID`, `name TEXT NOT NULL`, `status TEXT NOT NULL` (`Active|Suspended|Deleted`), `created_at TIMESTAMPTZ`, `updated_at TIMESTAMPTZ`.
- **Constraints:** unique(name) optional by policy.
- **Indexes:** status.

### 1.3 User
- **Fields:** `user_id PK UUID`, `organisation_id FK`, `auth_subject TEXT NOT NULL` (IdP subject), `email TEXT NULL` (account only), `display_name TEXT NULL`, `status TEXT NOT NULL`, `created_at`, `updated_at`.
- **Constraints:** unique(`organisation_id`,`auth_subject`); unique(`auth_subject`) if single-org.
- **Indexes:** org_id, auth_subject.

### 1.4 Role
- **Fields:** `role_id PK UUID`, `organisation_id FK`, `title TEXT NOT NULL`, `lifecycle_status TEXT NOT NULL` (`Draft|Active|Paused|Archived`), `created_by_user_id FK`, `created_at`, `updated_at`, `archived_at NULL`.
- **Constraints:** FK org; lifecycle enum check.
- **Indexes:** (organisation_id, lifecycle_status), (organisation_id, updated_at desc).

### 1.5 RoleConfigurationVersion
- **Fields:** `configuration_version_id PK UUID`, `role_id FK`, `version_number INT NOT NULL`, `status TEXT NOT NULL` (`Draft|Published|Superseded`), `config_payload JSONB NOT NULL`, `rubric_version TEXT NOT NULL`, `created_by_user_id FK`, `created_at`, `published_at NULL`.
- **Constraints:** unique(role_id, version_number); published rows immutable (DB trigger rejecting UPDATE/DELETE except limited admin migration path). `config_payload` schema-validated.
- **Indexes:** (role_id, version_number desc), (role_id, status).
- **config_payload (allowlisted):** title, jobDescription, location, employmentType, mandatoryRequirements[], preferredRequirements[], experienceRequirements, noticePeriodRule, strictness, scoringWeights, knockoutRules, evidenceRules, confidenceRules, roleSpecificCriteria.

### 1.6 ActiveRoleAssignment
- **Fields:** `user_id PK/FK`, `role_id FK`, `configuration_version_id FK NULL` (optional pointer to latest published for cache; authoritative config is role's latest published at read time unless explicitly version-pinned by workflow), `assigned_at`, `assignment_version BIGINT NOT NULL`.
- **Constraints:** one row per user; role must be Active and same org as user.
- **Indexes:** role_id.

### 1.7 Evaluation
- **Fields:** `evaluation_id PK UUID`, `organisation_id FK`, `role_id FK`, `configuration_version_id FK`, `evaluation_type TEXT NOT NULL` (`CandidateCard|ProfileAudit`), `evaluation_status TEXT NOT NULL` (`Requested|Processing|Completed|Failed|Cancelled`), `engine_version TEXT NOT NULL`, `rubric_version TEXT NOT NULL`, `overall_score NUMERIC(5,2) NULL`, `verdict TEXT NULL`, `confidence TEXT/JSONB NULL`, `result_payload JSONB NULL` (minimised), `failure_code TEXT NULL`, `failure_message_safe TEXT NULL`, `created_by_user_id FK`, `created_at`, `completed_at NULL`, `retention_expiry_at TIMESTAMPTZ NOT NULL`, `idempotency_key_hash TEXT NULL`, `input_fingerprint_hash TEXT NULL`.
- **Constraints:** config version must belong to role; role belongs to org; no candidate identity columns. Unique (organisation_id, created_by_user_id, idempotency_key_hash) where not null.
- **Indexes:** (role_id, created_at desc), (role_id, configuration_version_id, created_at desc), retention_expiry_at, status.
- **result_payload allowlist:** requirementResults.mandatory/preferred[], evidenceAssessments[], experienceAssessment, noticePeriodAssessment, strengths[], gaps[], knockoutReasons[], explanation, confidenceDetails, processingMetadata (model/provider/latencyMs/requestId only; no candidate data).

### 1.8 AuditEvent
- **Fields:** `event_id PK UUID`, `organisation_id FK`, `actor_user_id FK NULL`, `event_type TEXT`, `object_type TEXT`, `object_id UUID/TEXT`, `occurred_at`, `metadata JSONB` (non-sensitive).
- **Forbidden metadata:** candidate names, emails, phones, URLs, profile IDs, raw profile/CV text, prompts/responses.

### 1.9 DeletionEvent
- **Fields:** `deletion_id PK UUID`, `organisation_id FK NULL`, `object_type TEXT`, `object_id UUID/TEXT`, `deletion_reason TEXT`, `requested_at`, `completed_at`, `status TEXT`.

## 2. Fields that must never be persisted in evaluation storage/logs/analytics

Candidate name, email, phone number, photo/image, profile URL, platform profile/candidate ID, full profile text, CV/resume text/attachment, identity mapping keys, raw prompts containing candidate data, raw model responses containing candidate data, browser-local candidate identifiers beyond transient runtime memory.

## 3. API contracts (`/api/v1`)

### 3.1 Common rules
- Auth: Bearer JWT (OIDC) required except health.
- Org isolation: derived from token; never client-supplied org ID.
- Errors: RFC 9457 problem-details style `{type,title,status,detail,code,traceId,errors?}`.
- Idempotency: `Idempotency-Key` header required for POST evaluation/profile-audit creation.
- Concurrency: `If-Match`/ETag or `assignmentVersion`/`configVersion` checks for mutation conflicts.

### 3.2 Endpoints

| Method | Route | Purpose | Auth | Key request | Key response |
|---|---|---|---|---|---|
| GET | `/api/v1/me` | Current user/org context | Yes | - | user, org, permissions |
| GET | `/api/v1/active-role` | Get active role assignment | Yes | - | assignment or `204/404` with explicit no-active-role code |
| PUT | `/api/v1/active-role` | Set active role | Yes | `{roleId}` | assignment + assignmentVersion |
| DELETE | `/api/v1/active-role` | Clear active role | Yes | - | cleared |
| POST | `/api/v1/roles` | Create role (Draft) | Yes | role identity/config draft | role + draft config |
| GET | `/api/v1/roles` | List roles | Yes | filters | roles[] |
| GET | `/api/v1/roles/{roleId}` | Get role | Yes | - | role + latest published config summary |
| PATCH | `/api/v1/roles/{roleId}` | Update role metadata/draft | Yes | patch | role |
| POST | `/api/v1/roles/{roleId}/activate` | Activate role | Yes | - | role |
| POST | `/api/v1/roles/{roleId}/pause` | Pause role | Yes | - | role; clears assignment if active |
| POST | `/api/v1/roles/{roleId}/archive` | Archive role | Yes | - | role; clears assignment if active |
| POST | `/api/v1/roles/{roleId}/restore` | Restore to Draft/Active per request | Yes | `{targetStatus}` | role |
| GET | `/api/v1/roles/{roleId}/configurations` | List versions | Yes | - | versions[] |
| GET | `/api/v1/roles/{roleId}/configurations/{versionId}` | Get version | Yes | - | immutable config |
| POST | `/api/v1/roles/{roleId}/configurations` | Create/publish new version | Yes | config payload + publish flag | version |
| POST | `/api/v1/evaluations` | Create card evaluation | Yes | `{roleId,configurationVersionId,candidatePayload,platformContext}` + Idempotency-Key | evaluation (Completed/Failed) or state |
| GET | `/api/v1/evaluations/{evaluationId}` | Get evaluation | Yes | - | evaluation |
| POST | `/api/v1/profile-audits` | Create profile audit | Yes | `{roleId,configurationVersionId,profilePayload,platformContext}` | audit evaluation result |
| GET | `/api/v1/roles/{roleId}/evaluations` | History | Yes | `configVersionId,status,from,to,cursor` | page of evaluations |
| GET | `/api/v1/roles/{roleId}/intelligence` | Aggregates | Yes | `configVersionId` required or `compareVersionIds[]` explicit | version-aware aggregates |
| POST | `/api/v1/admin/retention/run` | Internal/scheduled trigger | Admin/service | window | run summary |

### 3.3 Evaluation request (v1) — candidate payload (transient)

```json
{
  "roleId": "uuid",
  "configurationVersionId": "uuid",
  "platformContext": {"platform":"naukri|linkedin","sourceType":"search_card|profile"},
  "candidatePayload": {
    "displayLabel": "optional non-identifying local label",
    "designation": "string",
    "totalExperience": "string",
    "currentCompany": "string|null",
    "keySkills": ["string"],
    "noticePeriod": "string",
    "location": "string|null",
    "annualSalary": "string|null",
    "summaryText": "string"
  }
}
```
**Rules:** backend strips/ignores forbidden fields (`fullName`, `email`, `phone`, `profileUrl`, `photoUrl`, platform IDs). Forbidden fields are rejected with 400 validation error to prevent accidental contract drift.

### 3.4 Evaluation response (v1)

Contains only minimised fields from section 1.7/result allowlist. Includes `evaluationId`, `roleId`, `configurationVersionId`, `evaluationStatus`, `createdAt`, `completedAt`, `engineVersion`, `rubricVersion`, `overallScore`, `verdict`, `confidence`, `mandatoryResults`, `preferredResults`, `experienceAssessment`, `noticePeriodAssessment`, `strengths`, `gaps`, `knockoutReasons`, `explanation`, `processingMetadata`.

### 3.5 Error codes

| Code | HTTP | Meaning |
|---|---:|---|
| `auth.unauthenticated` | 401 | Missing/invalid token |
| `auth.forbidden` | 403 | No org/permission access |
| `role.not_found` | 404 | Role missing/inaccessible |
| `role.not_active` | 409 | Role cannot be activated/used |
| `role.active_assignment_required` | 409 | No active role |
| `config.version_not_found` | 404 | Version missing |
| `config.conflict` | 409 | Stale version/assignment |
| `evaluation.invalid_payload` | 400 | Schema/forbidden field |
| `evaluation.insufficient_evidence` | 200/422 policy (prefer 200 with verdict) | Explicit outcome in result |
| `evaluation.provider_unavailable` | 502 | AI provider failure; no fabricated result |
| `evaluation.failed` | 500 | Internal failure with safe message |
| `rate.limited` | 429 | Too many requests |

### 3.6 Legacy endpoint migration

| Legacy | Migration |
|---|---|
| `POST /api/evaluate` | Adapter maps JD+cards to active-role-less dev mode only (dev flag) or to v1 with explicit role/config. Production: deprecated. |
| `POST /api/analyze-profile` | Adapter to `/api/v1/profile-audits`; strip forbidden identity fields. |
| `POST /api/evaluate/linkedin-recruiter` | Alias to same adapter. |
| `POST /api/generate-search-string` | Keep as `/api/v1/roles/{roleId}/search-string` or utility endpoint with role context. |

Retire legacy endpoints after extension/web migration and telemetry shows no usage.
