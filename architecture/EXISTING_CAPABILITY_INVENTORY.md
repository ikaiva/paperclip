# Existing Capability Inventory

**Scope:** Audit of the repository as-is (no code changes).  
**Primary sources:** `Naukri_Automation/NaukriMatcher.Api/*`, `Naukri_Automation/naukri-extension/*`, `Naukri_Automation/README.md`, `Naukri_Automation/Dockerfile`, `Naukri_Automation/NaukriMatcher.Api.Tests/GeminiServiceTests.cs`.

Status legend (per request): Implemented and verified | Implemented but partially verified | Partially implemented | Documented but not implemented | Not found.

---

## 1. Backend API host & configuration

- **What it does:** Hosts a .NET 10 Minimal API (`paperclip API`) with CORS, JSON camelCase options, and DI for an HTTP-backed Gemini service.
- **Where implemented:** `Naukri_Automation/NaukriMatcher.Api/Program.cs` (`WebApplication.CreateBuilder`, `AddCors` policy `ExtensionAndLocalhostPolicy`, `AddHttpClient<IGeminiService, GeminiService>`, `MapGet/MapPost`); `Naukri_Automation/NaukriMatcher.Api/NaukriMatcher.Api.csproj` (`net10.0`, `InternalsVisibleTo NaukriMatcher.Api.Tests`); `Naukri_Automation/NaukriMatcher.Api/appsettings.json`; `Naukri_Automation/NaukriMatcher.Api/appsettings.Development.json`.
- **Actual execution path:** Process starts via `dotnet run`/container entrypoint -> `Program.cs` builds app -> registers `IHttpContextAccessor` and typed `HttpClient<IGeminiService, GeminiService>` (90s timeout) -> maps endpoints -> `app.Run()`.
- **Inputs:** Configuration keys `Gemini:ApiKey`, `Gemini:Model` (defaults to `gemini-2.5-flash` in code, but `appsettings.json` sets `gemini-3.5-flash-lite`); HTTP requests.
- **Outputs:** JSON responses / `Results.Ok` / `Results.BadRequest`.
- **Dependencies:** ASP.NET Core Minimal API, `System.Text.Json`.
- **Persistence behaviour:** None. No database, no file persistence, no repositories.
- **Error handling:** Endpoint-level `try/catch` returns `400 BadRequest { error = ex.Message }` for `/api/evaluate`, `/api/generate-search-string`, `/api/analyze-profile`, `/api/evaluate/linkedin-recruiter`. No global exception handler, no problem-details contract, no correlation IDs.
- **Test coverage:** No host/integration tests. Unit tests exist only for selected `GeminiService` helpers.
- **Status:** **Implemented but partially verified** (code present; no runtime/integration verification performed in this audit).

## 2. Health endpoints

- **What it does:** Exposes service liveness/identity.
- **Where implemented:** `Program.cs` `MapGet("/")` and `MapGet("/health")`.
- **Actual execution path:** GET `/` or `/health` -> returns anonymous object with status/timestamp (and service metadata on `/`).
- **Inputs:** None.
- **Outputs:** `200 OK` JSON (`Service`, `Framework`, `Status`, `Timestamp` / `Status`, `Timestamp`).
- **Dependencies:** ASP.NET Core routing.
- **Persistence behaviour:** None.
- **Error handling:** None specific.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 3. Candidate search-card evaluation (`/api/evaluate`)

- **What it does:** Accepts a job description + list of candidate cards and returns per-candidate match results.
- **Where implemented:** Endpoint: `Program.cs` `MapPost("/api/evaluate")`. Contract: `Models/EvaluationDtos.cs` (`EvaluationRequest`, `JobDescriptionDto`, `CandidateCardDto`, `EvaluationResult`, `EvaluationResponse`). Logic: `Services/IGeminiService.cs` `EvaluateCandidatesAsync`; `Services/GeminiService.cs` `EvaluateCandidatesAsync`, `ParseGeminiResponse`, `AlignWithCandidates`.
- **Actual execution path:** POST body deserialized to `EvaluationRequest` -> null/empty candidate list rejected with 400 -> `GeminiService.ResolveApiKey()` reads `X-Gemini-Api-Key` header or config/env `GEMINI_API_KEY` -> builds system instruction + prompt JSON -> POSTs to `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key=...` -> parses Gemini `candidates[0].content.parts[0].text` as JSON -> aligns results to original candidate IDs (case-insensitive, de-duped) -> returns `EvaluationResponse`.
- **Inputs:** `JobDescriptionDto` (title/rawText/mandatorySkills/preferredSkills/maxNoticePeriodDays/location/targetCompany) and `CandidateCardDto[]` (candidateId, designation, totalExperience, keySkills, noticePeriod, location, annualSalary, snippet, currentCompany).
- **Outputs:** `EvaluationResult[]` (`candidateId, matchPercentage, recommendation, reasoning, locationMatch, isRelevantCompany, companyRelevance, candidateCompany`).
- **Dependencies:** Gemini HTTP API, API key (header/config/env), internet access.
- **Persistence behaviour:** None. Request/response/candidate data not stored; prompts/responses not persisted. (Logging exists only on Gemini failure/parse failure paths.)
- **Error handling:** Missing API key throws `InvalidOperationException` ("Gemini API key is required..."). Non-success Gemini response logged and thrown as user-facing `InvalidOperationException` with parsed Gemini message when available. Parse failures throw. Endpoint maps exceptions to 400. Missing model-output candidates are synthesized as `MAYBE/50` in `AlignWithCandidates`.
- **Test coverage:** `GeminiServiceTests` covers `AlignWithCandidates` (dedupe, case-insensitive, missing synthesized, order preserved) and `CleanJsonString`. No tests for endpoint, HTTP call, or `EvaluateCandidatesAsync` end-to-end.
- **Status:** **Implemented but partially verified**.

## 4. Deep profile / resume analysis (`/api/analyze-profile`)

- **What it does:** Performs a deep "career audit" of a detailed profile against a JD; returns structured audit including tech-authenticity, stability, notice-period categorization, company-domain relevance, and interview questions.
- **Where implemented:** Endpoint: `Program.cs` `MapPost("/api/analyze-profile")`. DTOs: `ProfileAnalysisRequest`, `DetailedCandidateProfileDto`, `WorkExperienceDto`, `ProfileAnalysisResult`, `TechUsageAudit`, `InterviewQuestionDto`. Logic: `GeminiService.AnalyzeDetailedProfileAsync`, `ParseProfileAnalysisResponse`, `ParseProfileAnalysisFallback`, `FormatExecutiveSummaryHtml`, `Esc`.
- **Actual execution path:** POST -> validates request/profile non-null -> resolves API key -> builds long system instruction (HTML formatting rules, notice-period categories, company relevance, stability, tech audit rules, 5 interview questions JSON schema) -> sends profile/JD to Gemini -> parses JSON (direct object or `evaluations[0]`) -> enriches `ExecutiveSummary` via `FormatExecutiveSummaryHtml` (HTML-encodes untrusted text) -> returns `ProfileAnalysisResult`.
- **Inputs:** `JobDescriptionDto` + `DetailedCandidateProfileDto` (identity-like fields: `candidateId`, `fullName`, designation, experience, notice period, location, salary, key skills, experiences[], resumeHeadline, fullProfileRawText).
- **Outputs:** `ProfileAnalysisResult` (score, recommendation, executiveSummary HTML, techAudits, strengths, redFlags, interviewQuestions, notice/category/relievedDate/switches/currentCompanyHandsOn/company relevance fields).
- **Dependencies:** Gemini API/key, HTML formatting helpers.
- **Persistence behaviour:** None (transient in-memory only). Raw profile text is sent to Gemini.
- **Error handling:** Missing key/null profile throws; Gemini/parse failures surface as 400 via endpoint. Fallback parser `ParseProfileAnalysisFallback` is defensive for wrong-typed/missing fields (verified by test for no-throw on malformed types).
- **Test coverage:** Unit tests for `Esc`, `FormatExecutiveSummaryHtml` (escapes script/uses tokens), and `ParseProfileAnalysisFallback` tolerance. No endpoint/integration test; no test proving no-persistence/log-redaction.
- **Status:** **Implemented but partially verified**.

## 5. LinkedIn recruiter analysis endpoint (`/api/evaluate/linkedin-recruiter`)

- **What it does:** Platform-labeled entry point for LinkedIn profile analysis.
- **Where implemented:** `Program.cs` `MapPost("/api/evaluate/linkedin-recruiter")`; `IGeminiService.AnalyzeLinkedInProfileAsync`; `GeminiService.AnalyzeLinkedInProfileAsync`.
- **Actual execution path:** POST validates request/profile -> delegates directly to `AnalyzeDetailedProfileAsync` (same prompt/parse path). No LinkedIn-specific branching.
- **Inputs/Outputs:** Same as profile analysis.
- **Dependencies/Persistence/Error handling:** Same as profile analysis.
- **Test coverage:** Not found (no test for delegation/endpoint).
- **Status:** **Implemented but partially verified** (thin alias over deep-profile analysis).

## 6. Boolean search-string generation (`/api/generate-search-string`)

- **What it does:** Generates a boolean sourcing string from JD; falls back to deterministic builder on Gemini failure/missing key.
- **Where implemented:** `Program.cs` `MapPost("/api/generate-search-string")`; `GeminiService.GenerateSearchStringsAsync`; `GeminiService.BuildDeterministicSearchString`.
- **Actual execution path:** POST JD -> if API key present, attempt Gemini JSON `{"searchString":...}`; on any exception or non-success parse, log warning and return deterministic string. If no key, deterministic path used directly.
- **Inputs:** `JobDescriptionDto`.
- **Outputs:** `{ searchString: string }`.
- **Dependencies:** Gemini optional; deterministic builder has no external dependency.
- **Persistence behaviour:** None.
- **Error handling:** Graceful fallback to deterministic builder; endpoint catches outer exceptions to 400.
- **Test coverage:** `BuildDeterministicSearchString` has one unit test (dotnet grouping/role terms). No test for Gemini path/fallback behavior.
- **Status:** **Implemented but partially verified**.

## 7. Chrome extension shell (MV3)

- **What it does:** Manifest V3 extension targeting Naukri/LinkedIn/localhost/file pages; popup action + background service worker + content script.
- **Where implemented:** `Naukri_Automation/naukri-extension/manifest.json`, `background.js`, `popup.html/.js/.css`, `content.js/.css`, icons/fonts/wordmarks.
- **Actual execution path:** Extension loads content script on matched pages (`document_idle`, all frames). Popup opens `popup.html`; user actions send messages to content script/background. Background handles `CALL_API` and dev reload alarm.
- **Inputs:** User form inputs, active tab DOM, stored settings.
- **Outputs:** In-page badges/modal, popup summary/status alerts.
- **Dependencies:** Chrome extension APIs (`runtime`, `tabs`, `scripting`, `storage`, `alarms`), local/backend API.
- **Persistence behaviour:** `chrome.storage.local` for API URL, Gemini key, JD/skills/notice settings (`popup.js` keys `naukri_*`; content reads same keys and stores key on modal save).
- **Error handling:** Popup/content show alerts/errors; content falls back to direct fetch when background proxy unavailable.
- **Test coverage:** No automated extension tests found. Manual mock pages exist (`test-naukri-page.html`, `test-candidate-profile.html`, `test-linkedin-page.html`).
- **Status:** **Implemented but partially verified**.

## 8. Extension background API proxy + dev reload

- **What it does:** Proxies API calls from content/popup to backend; includes dev-only auto-reload poller.
- **Where implemented:** `background.js`.
- **Actual execution path:** `chrome.runtime.onMessage` listens for `action: 'CALL_API'` -> `fetch(url, {method, headers incl. Content-Type/Accept, body JSON})` -> parses JSON/text -> responds `{success,data}` or `{success:false,error,statusCode}`. Dev reload polls `http://127.0.0.1:35729/reload-token` every minute via `chrome.alarms`; reloads extension on token change.
- **Inputs:** Message `{url, method, body, headers}`.
- **Outputs:** Message response to sender.
- **Dependencies:** `fetch`, Chrome runtime/alarms.
- **Persistence behaviour:** In-memory `lastToken` only.
- **Error handling:** Catches fetch/JSON parse errors; returns error response. Dev reload errors ignored.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 9. Popup JD configuration and search-card evaluation flow

- **What it does:** Collects JD/settings, scrapes cards from active tab, calls `/api/evaluate`, injects badges, shows summary counts.
- **Where implemented:** `popup.html` (fields/buttons), `popup.js` (DOMContentLoaded handler).
- **Actual execution path:** Restore/save settings from/to `chrome.storage.local` -> on Evaluate: validate JD -> `ensureContentScript` (PING, else inject content.js/css) -> send `SCRAPE_CANDIDATES` -> POST to `${baseApi}/api/evaluate` via `callApiViaBackground` (background `CALL_API`, fallback `directFetch`) with `X-Gemini-Api-Key` header when present -> send `INJECT_EVALUATIONS` -> compute Worth/Maybe/Skip counts.
- **Inputs:** API URL, Gemini key, job title, mandatory/preferred skills, max notice, raw JD; active tab cards.
- **Outputs:** Status alert, result counts (`countWorth/countMaybe/countSkip`), on-page badges.
- **Dependencies:** Content script message contract, backend `/api/evaluate`, Chrome tabs/scripting/storage.
- **Persistence behaviour:** Settings persisted in `chrome.storage.local`; no evaluation results persisted.
- **Error handling:** Missing JD/key/tab/cards surfaced as alerts; API errors surfaced; background failure falls back to direct fetch.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 10. Popup deep-audit flow (Naukri profile / resume)

- **What it does:** Triggers deep profile audit on active tab.
- **Where implemented:** `popup.js` Deep Analyze button handler; content script `START_DEEP_AUDIT` handler.
- **Actual execution path:** Validate JD -> ensure content script -> send `START_DEEP_AUDIT` with apiUrl/apiKey/jobDescription -> content script scrapes detailed profile (including attached CV iframe/text/PDF text layer where accessible) and calls `/api/analyze-profile` via background proxy/direct fetch -> renders modal.
- **Inputs:** JD/settings, active page DOM/profile/CV text.
- **Outputs:** In-page audit modal (score/verdict/tech audits/strengths/red flags/questions/copy button). Popup shows success/error alert.
- **Dependencies:** DOM selectors for Naukri profile pages; backend `/api/analyze-profile`.
- **Persistence behaviour:** No audit persistence; API key may be stored locally.
- **Error handling:** Missing profile/content script errors surfaced; API key missing prompts settings; endpoint errors rendered in modal.
- **Test coverage:** Not found (manual test page only).
- **Status:** **Implemented but partially verified**.

## 11. Popup LinkedIn Recruiter audit flow

- **What it does:** Triggers LinkedIn-specific audit action from popup.
- **Where implemented:** `popup.js` `linkedInAuditBtn` handler; `content.js` `START_LINKEDIN_AUDIT` branch and `runDeepProfileAudit(..., 'linkedin_recruiter')`.
- **Actual execution path:** Validates JD and active tab is linkedin.com -> sends `START_LINKEDIN_AUDIT` -> content script scrapes LinkedIn profile containers -> calls `/api/evaluate/linkedin-recruiter` first with `X-Platform: linkedin_recruiter`; on 404/501 falls back to `/api/analyze-profile`.
- **Inputs:** JD/settings, LinkedIn DOM.
- **Outputs:** In-page modal; popup alert.
- **Dependencies:** LinkedIn DOM structure, backend endpoint alias.
- **Persistence behaviour:** None beyond local settings.
- **Error handling:** Non-LinkedIn tab warns; API errors surfaced; explicit endpoint fallback.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 12. Content-script candidate scraping & badge injection

- **What it does:** Scrapes Naukri-like candidate cards and injects evaluation badges.
- **Where implemented:** `content.js` (`CARD_SELECTORS`, `getCandidateCardElements`, `extractCandidateCardData`, `scrapeAllCandidateCards`, `injectCardBadge`, `renderCardEvaluations`).
- **Actual execution path:** On `SCRAPE_CANDIDATES`, scrapes card fields (id/designation/experience/skills/notice/location/salary/snippet) and assigns `data-naukri-ai-id`. On `INJECT_EVALUATIONS`, finds matching card by escaped id and prepends badge with score/verdict/reasoning.
- **Inputs:** DOM card elements.
- **Outputs:** Candidate DTO-shaped objects; DOM badge elements.
- **Dependencies:** Naukri DOM selectors; CSS classes in `content.css`.
- **Persistence behaviour:** None.
- **Error handling:** Defensive selectors/defaults (`Not specified` etc.); missing cards ignored.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 13. Content-script profile scraping (Naukri + LinkedIn) & modal rendering

- **What it does:** Scrapes detailed profile/resume text and renders audit modal.
- **Where implemented:** `content.js` (`isCandidateProfilePage`, `isLinkedInPlatform`, `hasAttachedResumeOnPage`, `extractAttachedCvText`, `scrapeDetailedCandidateProfile`, `runDeepProfileAudit`, `renderAuditSuccess`, `renderAuditError`).
- **Actual execution path:** Detects profile page/platform -> scrapes primary container while excluding sidebars/similar-candidate areas -> extracts identity/skills/experience/CV iframe text -> posts audit request -> renders modal with score, recommendation, tech audits, strengths/red flags, interview Q&A/keywords; includes copy/close/retry and API-key save path on error.
- **Inputs:** DOM, stored Gemini key, API URL/JD.
- **Outputs:** `DetailedCandidateProfileDto` payload; modal UI.
- **Dependencies:** DOM structure, background/direct fetch, backend audit endpoints.
- **Persistence behaviour:** Can save Gemini key to `chrome.storage.local` from modal (`naukri_gemini_api_key`). No audit persistence.
- **Error handling:** Missing key shows modal prompt; endpoint 404/501 LinkedIn fallback; direct fetch fallback; modal displays errors.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 14. Floating in-page audit button

- **What it does:** Injects a floating "paperclip Audit" button on detected profile pages.
- **Where implemented:** `content.js` `injectProfilePageFloatingButton()`.
- **Actual execution path:** If profile page and button absent, injects button (LinkedIn-aware label) -> click loads settings from `chrome.storage.local` -> invokes `runDeepProfileAudit` with platform.
- **Inputs:** Local stored settings; page DOM.
- **Outputs:** FAB button; triggers audit modal.
- **Dependencies:** Chrome storage/runtime.
- **Persistence behaviour:** Reads local settings only.
- **Error handling:** Minimal; relies on audit flow error handling.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 15. Docker packaging

- **What it does:** Builds and runs API container.
- **Where implemented:** `Naukri_Automation/Dockerfile`.
- **Actual execution path:** Multi-stage build (`dotnet/sdk:10.0` publish -> `dotnet/aspnet:10.0` runtime), exposes port 10000, sets `ASPNETCORE_HTTP_PORTS=10000`, runs `NaukriMatcher.Api.dll`.
- **Inputs:** Source tree.
- **Outputs:** Container image/runtime.
- **Dependencies:** .NET 10 images.
- **Persistence behaviour:** None.
- **Error handling:** None beyond build/runtime defaults.
- **Test coverage:** Not found.
- **Status:** **Implemented but partially verified**.

## 16. Automated tests (backend helpers)

- **What it does:** Validates selected helper behaviors in `GeminiService`.
- **Where implemented:** `Naukri_Automation/NaukriMatcher.Api.Tests/GeminiServiceTests.cs`.
- **Actual execution path:** xUnit tests call internal/static methods (`Esc`, `CleanJsonString`, `AlignWithCandidates`, `BuildDeterministicSearchString`, `FormatExecutiveSummaryHtml`, `ParseProfileAnalysisFallback`).
- **Inputs:** In-memory DTOs/strings.
- **Outputs:** Test assertions.
- **Dependencies:** xUnit, project reference/internals visibility.
- **Persistence behaviour:** None.
- **Error handling:** Asserts no-throw/expected values.
- **Test coverage:** Present for these helpers only.
- **Status:** **Implemented and verified (static inspection only; tests not executed in this audit)**.

---

## Capabilities expected by master spec but not found

| Capability | Status | Evidence |
|---|---|---|
| Role domain/model/lifecycle (Draft/Active/Paused/Archived) | Not found | No role entities/endpoints/storage in `NaukriMatcher.Api`; no "role" concept beyond JD text in extension. |
| Global active-role assignment & cross-environment sync | Not found | No backend assignment; extension stores only local JD/settings in `chrome.storage.local`. |
| Role configuration versioning / immutable published versions | Not found | No version entities/endpoints; requests carry ad-hoc JD payloads. |
| Evaluation persistence/history retrieval | Not found | No DB/context/repository; endpoints return responses only. |
| Role-level intelligence/analytics | Not found | No analytics endpoints/storage. |
| Authentication/identity/organisation isolation | Not found | No auth middleware, no user/org models, CORS `AllowAnyOrigin()`. |
| Retention/deletion/audit events | Not found | No retention jobs, deletion endpoints, audit-event model. |
| Web application (React/TS workspace) | Not found | No web app project in repo. |
| Shared versioned API contracts for role/evaluation lifecycle | Partially implemented / not aligned | Existing endpoints are unversioned (`/api/*`) and JD-centric, not role/config-version-centric. |

## Key contradictions / risks observed (evidence-based)

- **Name drift:** API and UI use "NaukriMatcher"/"Naukri AI Candidate Matcher" while master spec/product is "Paperclip" (`Program.cs` service name is `paperclip API`, README/title mostly Naukri-oriented).
- **Privacy contract mismatch:** Spec forbids persisting candidate identity/profile data; current system forwards full profile/raw CV text to Gemini and accepts/stores Gemini key locally but has no persistence layer at all (good for no-storage, but also no evaluation persistence/audit controls required by spec). Candidate identifiers/names are processed and returned.
- **Security posture mismatch:** `AllowAnyOrigin`, no auth, API key can be passed from client header and also stored in local browser storage.
- **Model/config drift:** code default model `gemini-2.5-flash`, `appsettings.json` sets `gemini-3.5-flash-lite`, README mentions `gemini-2.5-flash`.
- **Endpoint mismatch:** Extension has LinkedIn-specific endpoint fallback logic (`/api/evaluate/linkedin-recruiter` -> `/api/analyze-profile`), indicating contract instability risk.
