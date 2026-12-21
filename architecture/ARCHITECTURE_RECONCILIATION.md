# Architecture Reconciliation

**Status:** Documentation/architecture reconciliation only. No application source code, configuration, dependencies, or infrastructure were modified.
**Date:** 2026-05-13 (audit context)
**Baseline inputs:** `MASTER_SPEC.md` (repo root), `architecture/EXISTING_CAPABILITY_INVENTORY.md`, `architecture/ARCHITECTURE_GAP_ANALYSIS.md`, `architecture/TARGET_SYSTEM_ARCHITECTURE.md`, `architecture/IMPLEMENTATION_ROADMAP.md`, and repository source under `Naukri_Automation/`.

## 1. Source reconciliation

### 1.1 Specification files

| File | Present | Role | Finding |
|---|---|---|---|
| `PAPERCLIP_MASTER_SPEC.md` | No | Requested by audit prompt | **Contradictory/missing reference.** The requested canonical filename does not exist in the repository. |
| `MASTER_SPEC.md` | Yes (`C:\Users\surendhar\OneDrive\Desktop\ikaiva\ikaiva projects\paperclip\MASTER_SPEC.md`) | Available master spec | Contains "PAPERCLIP Master Product & System Specification v1.0, Architecture baseline". Content is comprehensive and internally aligns with the confirmed product instructions provided in this task. |

**Resolution (explicit):** `MASTER_SPEC.md` is treated as the current canonical master specification for this reconciliation because it is the only master-spec document present and its content matches the confirmed product identity/decisions. The filename discrepancy remains unresolved as a documentation-governance action: product owner should confirm whether to rename/copy to `PAPERCLIP_MASTER_SPEC.md` or declare `MASTER_SPEC.md` canonical. No files were renamed.

### 1.2 Documentation inspected

- `MASTER_SPEC.md` (full read).
- `architecture/EXISTING_CAPABILITY_INVENTORY.md` (full read).
- `architecture/ARCHITECTURE_GAP_ANALYSIS.md` (full read).
- `architecture/TARGET_SYSTEM_ARCHITECTURE.md` (full read).
- `architecture/IMPLEMENTATION_ROADMAP.md` (full read).
- `Naukri_Automation/README.md`.
- `Naukri_Automation/naukri_automation_analysis.md`.
- `Naukri_Automation/Dockerfile`.
- `Naukri_Automation/naukri-extension/package.json`, `dev-server.cjs`.

### 1.3 Code/tests inspected (execution-path tracing)

| Area | Files/symbols inspected | Verification |
|---|---|---|
| API host/endpoints | `NaukriMatcher.Api/Program.cs` (`MapGet /`, `/health`, `MapPost /api/evaluate`, `/api/generate-search-string`, `/api/analyze-profile`, `/api/evaluate/linkedin-recruiter`) | Verified |
| Contracts | `NaukriMatcher.Api/Models/EvaluationDtos.cs` (records: `EvaluationRequest`, `JobDescriptionDto`, `CandidateCardDto`, `EvaluationResult`, `EvaluationResponse`, `ProfileAnalysisRequest`, `DetailedCandidateProfileDto`, `WorkExperienceDto`, `ProfileAnalysisResult`, `InterviewQuestionDto`, `TechUsageAudit`) | Verified |
| AI/evaluation logic | `NaukriMatcher.Api/Services/IGeminiService.cs`; `NaukriMatcher.Api/Services/GeminiService.cs` (`ResolveApiKey`, `EvaluateCandidatesAsync`, `ParseGeminiResponse`, `AlignWithCandidates`, `AnalyzeDetailedProfileAsync`, `ParseProfileAnalysisFallback`, `AnalyzeLinkedInProfileAsync`, `GenerateSearchStringsAsync`, `BuildDeterministicSearchString`, `Esc`, `FormatExecutiveSummaryHtml`) | Verified |
| Config/build | `NaukriMatcher.Api/appsettings.json`, `appsettings.Development.json`, `NaukriMatcher.Api.csproj` | Verified |
| Tests | `NaukriMatcher.Api.Tests/GeminiServiceTests.cs` (xUnit tests for helpers/fallback) | Partially verified (static inspection; tests not executed) |
| Extension shell | `naukri-extension/manifest.json`, `background.js`, `popup.html`, `popup.js`, `content.js` (scrape/evaluate/audit flows, LinkedIn fallback, local storage keys) | Verified |
| Dev tooling | `naukri-extension/dev-server.cjs`, `package.json` | Verified |

No database, EF Core, migrations, auth middleware, role entities, or web app source were found.

## 2. Reconciliation of previous audit findings

The four audit files are directionally accurate. Corrections/additions:

| Prior finding | Correction / refinement |
|---|---|
| `PAPERCLIP_MASTER_SPEC.md` missing | Confirmed. Also confirmed `MASTER_SPEC.md` exists and is substantive; this is a naming/governance issue, not absence of spec content. |
| LinkedIn endpoint is thin alias | Confirmed. Additionally, extension `content.js` calls `/api/evaluate/linkedin-recruiter` then falls back to `/api/analyze-profile` on 404/501 (`runDeepProfileAudit` / `callApiThroughExtension`). This makes the endpoint a compatibility surface, not dead code. |
| No persistence | Confirmed. Also no logging sink/redaction config beyond default ASP.NET logging; Gemini failures log error bodies (`GeminiService` logs status/error body) and parse failures log raw JSON. Candidate/profile data can appear in logs on those paths (risk). |
| API key handling | Confirmed. Key is accepted from `X-Gemini-Api-Key` header (`ResolveApiKey`) and stored in extension `chrome.storage.local` (`naukri_gemini_api_key`). It is also injectable via audit modal and sent by background proxy/direct fetch. |
| CORS | Confirmed. `AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()` in `Program.cs`. |
| Boolean search endpoint | Confirmed existing (`/api/generate-search-string`). Spec classifies Boolean search as existing backend capability needing workflow reconciliation - this is an extension point, not a core role-evaluation invariant. |
| Profile audit returns candidate name | Confirmed (`ProfileAnalysisResult.CandidateName`, modal renders it). Raw profile/CV text is scraped (`content.js` up to 50000 chars) and sent to backend/Gemini. |
| No web app | Confirmed. |
| Test status | Confirmed helper tests exist; no endpoint/integration/extension/privacy tests. Not executed in this audit. |

## 3. Confirmed requirements (settled)

- **Product:** recruiter-facing hiring-decision intelligence; not ATS/CRM/candidate DB/pipeline.
- **Core relation:** Role -> Evaluation -> Result -> Recruiter decision.
- **Environments:** Chrome extension + web application + authoritative shared backend/domain.
- **Role authority:** backend authoritative for active-role assignment and shared state.
- **Active role:** exactly one per recruiter, global across Paperclip, remembered until explicit switch, never silently selected.
- **Role lifecycle:** Draft -> Active -> Paused or Archived. Only Active assignable. Pausing/archiving active role clears assignment.
- **Config versioning:** edit creates new immutable version; evaluations pinned to exact version; no silent historical reassessment.
- **Web app:** opens into globally active role; explicit path when none exists.
- **Evaluation retention:** retain structured assessment/reasoning; do not retain candidate identity/profile/CV/URLs/photos/platform IDs/mappings.
- **Privacy:** no identity DB via logs/analytics/prompts/metadata; retained records treated as potentially personal data until legal/re-ID assessment; do not claim anonymous.
- **Version-aware intelligence:** immutable records; filter by version; cross-version comparisons labelled; aggregates separated by version by default; no unique-candidate counts; small-group/re-ID safeguards.
- **Evaluation philosophy:** distinguish mandatory/preferred/evidence/missing/failed/unknown; missing evidence != missing skill; unknown != failed; knockout distinct from weighted scoring; explainable; LLM not authoritative without deterministic validation.

## 4. Existing capabilities (reconciled)

| Capability | Status | Evidence | Decision |
|---|---|---|---|
| Card evaluation (Naukri) | Implemented but partially verified | `/api/evaluate`, `EvaluateCandidatesAsync`, `content.js` scrape/inject, popup Evaluate button | Keep as legacy adapter; migrate to role-versioned evaluation contract. |
| Deep profile audit | Implemented but partially verified | `/api/analyze-profile`, `AnalyzeDetailedProfileAsync`, content modal/FAB | Keep; migrate to profile-audit contract with privacy minimisation and deterministic validation. |
| LinkedIn audit | Implemented but partially verified | `/api/evaluate/linkedin-recruiter` alias; content LinkedIn scraping/fallback | Keep as compatibility endpoint; fold into platform-aware v1 profile-audit. |
| Boolean search generation | Implemented but partially verified | `/api/generate-search-string`, deterministic fallback | Keep; reconcile as optional role-context tool, not core invariant. |
| Extension DOM extraction/rendering | Implemented but partially verified | `content.js` selectors/badges/modal | Extend; add active-role/auth/state handling. |
| Background API proxy | Implemented but partially verified | `background.js` `CALL_API` | Extend for auth headers and v1 endpoints. |
| Local settings persistence | Implemented but partially verified | `popup.js` / `content.js` `chrome.storage.local` | Modify: keep only UI cache/preferences; remove authority for role/evaluation. |
| Gemini provider integration | Implemented but partially verified | `GeminiService`, config/env/header key | Extend: provider interface + server-side secret + schema validation. |
| Health endpoints | Implemented but partially verified | `/`, `/health` | Keep. |
| Docker packaging | Implemented but partially verified | `Dockerfile` | Extend for DB/env/secrets. |
| Helper unit tests | Implemented (static) | `GeminiServiceTests.cs` | Extend substantially. |

## 5. Gaps (build/modify)

**Build from scratch:** role domain/lifecycle; config versioning; active-role assignment; auth/org isolation; PostgreSQL persistence; evaluation persistence/history; role intelligence; retention/deletion; audit events; web app; versioned API contracts; deterministic rubric validator; privacy redaction/log controls.

**Modify existing:** Program.cs composition; GeminiService split; DTOs/contracts; extension auth/role sync/state model; CORS/secrets/config; tests/CI.

## 6. Previous architectural recommendations — corrections

| Recommendation | Disposition | Reason |
|---|---|---|
| Modular monolith | **Keep** | Matches spec and current team/repo scale; no demonstrated need for microservices. |
| PostgreSQL + React/TS + MV3 + Gemini behind interface | **Keep** | Aligns with spec. |
| .NET 10 Minimal API | **Keep for now** | Existing stack; modularise before considering rewrite. |
| `/api/v1` parallel contracts | **Keep** | Required for extension compatibility. |
| BYOK from popup as production model | **Reject for production** | Insecure and conflicts with managed identity/secrets. Keep only as explicit dev-only fallback behind config flag. |
| LLM-proposed evidence + deterministic scoring | **Adopt** | Required by evaluation philosophy. |
| Synchronous-only evaluation | **Modify** | Keep sync UX initially but persist evaluation state/result and support idempotent request IDs; async worker optional later. |
| "Anonymous data" claim | **Reject** | Spec requires caution; use "minimised, non-identity evaluation records; potentially personal until assessed". |
| Auto-reload dev server in extension | **Keep dev-only** | No production impact; already isolated. |

## 7. Unresolved decisions requiring human validation

1. Canonical spec filename (`MASTER_SPEC.md` vs `PAPERCLIP_MASTER_SPEC.md`).
2. Managed identity provider selection (Entra ID/Auth0/Cognito/other) and tenant model.
3. Legal/privacy review for retained minimised records, 12-month default retention, and cross-border Gemini processing (India + other jurisdictions).
4. Whether dev-only BYOK is allowed in internal builds.
5. Calibration dataset/process for scoring weights and verdict thresholds.
6. Production hosting/secret-management stack (Azure/AWS/GCP/on-prem) and log retention policy.
7. Whether Boolean search generation remains in-scope for v1 web/extension UX.

## 8. Technical assumptions requiring validation

- Gemini API can return strict JSON reliably enough for schema validation with retry/repair; deterministic validator will handle invalid outputs as Failed/Insufficient Evidence.
- Existing Naukri/LinkedIn DOM selectors are brittle and will require selector contracts/tests against fixture pages.
- Current extension permissions (`host_permissions` broad http/https/file) are broader than needed for production and should be narrowed during migration.
- No existing production data needs migration (repo shows no DB). If any external deployment exists, migration plan must be confirmed.
