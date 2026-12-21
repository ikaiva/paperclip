# Canonical Product Requirements

**Status:** Canonical reconciled requirements for Paperclip.  
**Sources:** `MASTER_SPEC.md` (canonical content baseline), confirmed product-owner decisions in reconciliation prompt, verified repo behavior.  
**Rule:** Items labeled **Confirmed** are settled. Items labeled **Provisional** are allowed defaults pending validation. Items labeled **Proposed** are not product commitments.

## 1. Product identity (Confirmed)

- Paperclip is a recruiter-facing hiring-decision intelligence product.
- Purpose: help recruiters understand candidate suitability against a defined hiring role before investing further time and resources.
- Recruiter retains final hiring decision.
- Core relationship: **Role -> Evaluation -> Result -> Recruiter decision**.
- Environments: Chrome extension, web application, shared backend/domain foundation.
- Backend is authoritative for shared state and business rules.

## 2. Product boundaries (Confirmed)

Paperclip is:
- Role-centred hiring-decision intelligence system.
- Candidate evaluation and profile-analysis tool.
- Explainable assessment environment.
- Shared system across extension and web app.

Paperclip is not:
- ATS.
- CRM.
- Candidate database.
- Recruitment pipeline management system.
- Autonomous hiring decision-maker.

## 3. Role model (Confirmed)

- Role is the primary organising object.
- Every evaluation is associated with a role and exact immutable role configuration version.
- One globally active role per recruiter across Paperclip.
- Active role shared between extension and web app; remembered until explicit switch.
- Creating a role does not auto-activate it.
- Only Active roles can be assigned as active role.
- If active role is paused/archived, clear active assignment; do not auto-select replacement.
- Editing role creates new immutable configuration version.
- Previous evaluations remain associated with original configuration version.
- Editing role never silently reassesses historical evaluations.

### Role lifecycle (Confirmed)
`Draft -> Active -> Paused or Archived` (Paused/Archived can be explicitly reactivated/restored as allowed by policy).

### Role configuration content (Confirmed)
Identity: role ID, title, job description, organisation context, optional location/employment type.  
Requirements: mandatory skills, preferred skills, experience requirements, notice-period requirements, role-specific requirements, relevant criteria.  
Evaluation config: strictness, mandatory-condition rules, scoring rubric, scoring weights, evidence requirements, confidence requirements.  
Lifecycle state: Draft/Active/Paused/Archived.

## 4. Web application requirements (Confirmed)

- Opens directly into globally active role.
- If no active role exists, show explicit path to create/select/activate one.
- Functional destinations: role configuration/management, evaluation history, role-level intelligence, version-aware evaluation views, account/organisation/data controls.
- Navigation labels are not fixed by this requirement.

## 5. Extension requirements (Confirmed)

- Operates in recruiter workflows (Naukri, LinkedIn Recruiter; extensible to supported platforms).
- Retrieves active role from backend; does not own role truth.
- Collects candidate information transiently.
- Initiates evaluation/profile audit against active role/config version.
- Displays explainable results in context.
- Provides navigation to web workspace.
- Handles auth expiry, missing active role, role switch, provider failure, incomplete data.

## 6. Evaluation requirements (Confirmed)

- Evaluates transient candidate information against captured role configuration version.
- Distinguishes mandatory vs preferred requirements.
- Distinguishes evidence supporting requirement, missing evidence, confirmed failure, uncertainty.
- Missing evidence != missing skill.
- Unknown != failed.
- Knockout rules distinct from weighted scoring.
- Every result explains why.
- LLM output cannot be authoritative score/verdict without deterministic validation.
- Verdict categories (initial): Strong Match, Match, Partial Match, Not Recommended, Insufficient Evidence.
- Result must be structured and explainable.

### Evaluation result minimum fields (Confirmed)
Evaluation ID, role ID, role configuration version, timestamp, engine version, rubric version, overall score, verdict, confidence, mandatory requirement results, preferred requirement results, relevant experience assessment, skill evidence assessment, notice-period assessment (when applicable), strengths, gaps, knockout reasons, explanation/reasoning, non-identifying processing metadata.

## 7. History and intelligence (Confirmed)

- Retain evaluation results/reasoning, not candidate profiles/personal identity data.
- Individual records immutable and pinned to original config version.
- No silent historical reassessment.
- History can show evaluations across versions; filter by version.
- Cross-version comparisons clearly labelled.
- Aggregate intelligence separated by config version by default; no silent combination across materially different configs.
- No unique-candidate counts (no candidate identity retained).
- Small-group/re-identification safeguards required.

## 8. Privacy and data handling (Confirmed)

Do not persist: candidate names, emails, phone numbers, photographs, profile URLs, platform-specific candidate IDs, full candidate profiles, CVs, identity mappings.  
Do not create identity DB indirectly via logs/analytics/prompts/metadata.  
Retained evaluation records treated as potentially personal data until legal/re-identification assessment says otherwise.  
Do not claim anonymity merely because obvious identifiers removed.

## 9. Security and governance (Confirmed)

- Organisation isolation enforced server-side and in data model.
- Managed identity provider for authentication (specific provider provisional).
- Server-side authorization.
- Least-privilege secrets management.
- CORS restricted to known origins (not wildcard in production).
- Rate limiting/abuse prevention required.
- Audit events for sensitive actions without candidate PII.

## 10. Provisional defaults

- **Retention period:** 12 months default, pending legal/product validation. (Provisional)
- **Scoring weights:** Relevant skills 35%, Relevant experience 30%, Technical depth/evidence 20%, Role-specific requirements 15% as starting calibration defaults only. (Provisional)
- **Initial supported platforms:** Naukri, LinkedIn Recruiter. (Confirmed as current; extensible)
- **Boolean search generation:** existing capability; product workflow reconciliation required. (Provisional scope)

## 11. Proposals (not commitments)

- Async evaluation worker for long-running audits. (Proposed)
- Team-level workflows/collaboration. (Proposed)
- Additional platform integrations. (Proposed)
- Outreach and AI first-round interviews. (Proposed; out of current established scope except interview-question generation in profile analysis)

## 12. Acceptance criteria (product-level)

1. Recruiter can create/configure role.
2. Recruiter can explicitly activate role.
3. Same active role used across extension and web app.
4. Role changes create immutable config versions.
5. Evaluations remain associated with original role version.
6. Candidate identity/profile data not persistently stored.
7. Evaluations produce structured, explainable results.
8. Historical results retrievable without candidate identity.
9. Role intelligence is version-aware.
10. Failed/incomplete operations represented honestly.
11. Extension and web app share authoritative backend state.
12. No unsupported candidate/recruitment workflow introduced.
