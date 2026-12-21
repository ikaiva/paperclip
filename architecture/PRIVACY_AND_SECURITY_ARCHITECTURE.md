# Privacy and Security Architecture

**Status:** Definitive target architecture (documentation only).  
**Principle:** Evaluate transiently. Persist the assessment, not the candidate profile. No claim of legal compliance or anonymity.

## 1. Data classification

| Data class | Examples | Handling |
|---|---|---|
| Candidate transient data | scraped profile/CV text, name, contact details, URLs, platform IDs, skills/experience text | In-memory only during request; never persisted; never logged; never sent to analytics |
| Evaluation minimised record | score, verdict, confidence, requirement results, gaps, explanation, role/config/version IDs, timestamps | Persisted in PostgreSQL with retention/expiry |
| Account/org data | user auth subject, org name, role configs | Persisted; access-controlled |
| Secrets | Gemini API key, DB credentials, IdP client secrets | Secret manager/env; never in repo/client storage |
| Operational telemetry | request IDs, latencies, error codes | Persisted in logs/metrics with redaction |

## 2. Enforceable privacy controls

### 2.1 Collection minimisation
- Extension extracts only fields needed for evaluation. Forbidden identity fields are not included in v1 payload.
- Backend rejects payloads containing forbidden fields (`candidateName`, `email`, `phone`, `profileUrl`, `photoUrl`, `platformCandidateId`, `rawProfile`, `cvText` etc.) with `400 evaluation.invalid_payload`.
- Profile audit payload uses `summaryText`/structured evidence fields; raw CV/profile text may be processed transiently only if feature explicitly enabled by design review; preferred design: extension sends extracted structured facts and redacted evidence snippets, not full raw profile.

### 2.2 Transient processing
- Candidate payload exists in request scope memory only.
- No caching of candidate payloads in Redis/app cache.
- Provider calls pass minimised prompt content; prompts include instruction not to echo PII.
- Raw prompts/responses are not stored. For debugging, only redacted schema-validation errors and provider request IDs are logged.

### 2.3 Persistence allowlist
- Evaluation persistence uses explicit allowlist mapper. Any field not in allowlist is dropped.
- DB schema contains no candidate identity columns (enforced by migration review + tests).
- Stored explanations/evidence summaries pass PII regex scrubber (email/phone/URL patterns) before save; if scrubber triggers, record audit metadata (`pii_scrubbed=true`) without storing original text.

### 2.4 Logs, analytics, errors
- Structured logging redacts all request/response bodies for evaluation endpoints by default.
- Error responses contain safe codes/messages only; no payload echo.
- Analytics events use roleId/configVersionId/evaluationId/verdict/score buckets only; no candidate identifiers or free-text candidate content.
- Sentry/telemetry configured with PII scrubbing and request body drop.

### 2.5 Retention and deletion
- `retention_expiry_at` set at creation (default 12 months provisional).
- Daily retention job deletes expired Evaluation rows and associated result payloads; writes DeletionEvent.
- Manual deletion endpoint (admin/org owner) deletes evaluations by role or evaluation ID with AuditEvent+DeletionEvent.
- Backups follow same retention policy; restore process includes re-running deletion job.

## 3. Security architecture

### 3.1 Authentication
- OIDC/OAuth2 managed IdP. Web uses Authorization Code + PKCE. Extension uses `chrome.identity.launchWebAuthFlow` (or equivalent) with PKCE.
- API validates JWT signature, issuer, audience, expiry, nonce/state.
- No local password storage.

### 3.2 Authorization
- RBAC minimum: OrgOwner, Recruiter, Viewer (provisional). 
- Every query scoped by `organisation_id` from token claims.
- Role/config/evaluation access requires same-org membership.
- Active-role assignment only for own user unless admin support flow is explicitly approved.

### 3.3 Secrets and API keys
- Gemini key stored server-side in secret manager/env, injected at runtime.
- Dev-only BYOK allowed only when `PAPERCLIP_ALLOW_BYOK=true` in non-production; key accepted via header but never stored server-side and never logged.
- Extension does not store Gemini key in production mode; existing local key storage removed/migrated.

### 3.4 Network and API controls
- HTTPS only.
- CORS allowlist: web app origin(s) and extension origin (`chrome-extension://<id>`). No wildcard.
- Rate limiting: per-user and per-IP for evaluation endpoints; stricter for AI-backed endpoints.
- Request size limits (e.g. 256 KB structured payload; smaller for card eval).
- Timeout/circuit breaker for Gemini calls.
- Idempotency-Key required for create endpoints.

### 3.5 Abuse prevention
- Auth required for all v1 endpoints except health.
- WAF/rate limit at edge.
- Audit events for role activation, config publish, evaluation create/delete, auth failures threshold.
- Prompt-injection hardening: candidate text treated as untrusted data; system instructions fixed; schema-constrained output.

## 4. Third-party AI processing

- Data sent to Gemini: minimised role criteria and candidate evidence fields needed for assessment.
- Not sent: auth tokens, org secrets, candidate profile URLs/IDs/emails/phones/photos where extractable.
- Contractual/legal review required before production: DPA/terms, data residency, training opt-out, retention by provider.
- Provider adapter records provider/model/version and request ID only.

## 5. Threats and mitigations

| Threat | Mitigation |
|---|---|
| Candidate PII persisted accidentally | allowlist schema, DB constraints, mapper tests, code review checklist |
| PII in logs | body logging disabled, redaction, telemetry scrubbing |
| Cross-tenant data leak | org_id scoping, authz tests, DB indexes/constraints |
| Token theft | short-lived tokens, secure storage, HTTPS, CSP for web |
| Prompt injection via candidate text | untrusted-data framing, schema validation, deterministic scoring |
| Malicious extension origin / CORS abuse | strict origin allowlist, auth required |
| Excessive cost/abuse | rate limits, quotas, payload size limits |
| Re-identification via small aggregates | minimum cohort threshold (e.g. >=10) before showing aggregates; suppress sparse buckets |

## 6. Legal/privacy validation questions (require human/legal input)

- Is minimised evaluation output considered personal data in India (DPDP Act context) and other target jurisdictions?
- Is 12-month default retention defensible for recruitment decision records?
- What lawful basis/notice/consent model applies to recruiter-submitted candidate data processing?
- Are Gemini data-processing terms acceptable for cross-border transfer and retention?
- Required data subject/recruiter deletion workflows and response timelines?
- Whether IP/location/salary/notice-period snippets can become identifying in small datasets.

## 7. Verification

- Unit tests: forbidden-field rejection, allowlist mapper, scrubber.
- Integration tests: DB schema has no forbidden columns; logs contain no payloads; expired rows deleted.
- Security tests: authz cross-org negative tests, CORS/origin checks, rate-limit tests.
- Release gate: privacy checklist signed before production.
