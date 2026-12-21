# PAPERCLIP
## Master Product & System Specification

**Document:** Central Master Specification  
**Version:** 1.0  
**Status:** Architecture baseline  
**Product:** Paperclip  
**Product category:** Hiring-decision intelligence  
**Primary environments:** Chrome Extension and Web Application

---

# 1. PRODUCT DEFINITION

## 1.1 Purpose

Paperclip helps recruiters understand candidate suitability against a defined hiring role before investing further time and resources in the recruitment process.

It evaluates available candidate information, assesses evidence against role requirements, identifies strengths and gaps, and produces explainable results.

The recruiter retains final decision-making authority.

## 1.2 Product boundaries

Paperclip is:

- A role-centred hiring-decision intelligence system.
- A candidate evaluation and profile analysis tool.
- An explainable assessment environment.
- A shared system operating through a browser extension and web application.

Paperclip is not:

- An applicant tracking system.
- A candidate relationship management system.
- A candidate database.
- A recruitment pipeline manager.
- An autonomous hiring decision-maker.

## 1.3 Core product relationship

The product is built around:

**Role → Evaluation → Result → Recruiter decision**

The role defines the requirements. The evaluation assesses candidate information against those requirements. The result explains the assessment. The recruiter decides what happens next.

Every major product capability must support this relationship.

---

# 2. PRODUCT ENVIRONMENTS

## 2.1 Chrome extension

Purpose: Perform contextual candidate evaluation inside supported recruitment platforms.

Responsibilities:

- Identify the supported recruitment environment.
- Retrieve the recruiter's globally active role.
- Collect necessary candidate information transiently.
- Initiate candidate evaluation.
- Display evaluation results in context.
- Initiate detailed profile audits.
- Display profile audit results.
- Provide access to the relevant Paperclip web workspace.
- Communicate active-role changes and authentication state.

The extension must remain lightweight. It must not become a second role-management application.

## 2.2 Web application

Purpose: Provide the persistent role and evaluation workspace.

Primary responsibilities:

- Role creation and management.
- Role configuration.
- Role activation and switching.
- Configuration version history.
- Individual evaluation history.
- Role-level intelligence.
- Account and organisation management.
- Privacy and data controls.

The web application opens directly into the globally active role.

If no active role exists, Paperclip presents an explicit route to create or activate one. It never silently chooses a role.

## 2.3 Shared foundation

Both environments use the same underlying application foundation:

- Authentication and identity.
- Organisation and permissions.
- Role management.
- Active-role assignment.
- Configuration versioning.
- Evaluation engine.
- Evaluation persistence.
- Evaluation history.
- Privacy enforcement.
- Shared API contracts.

There must be one authoritative source of truth for role state.

---

# 3. ROLE ARCHITECTURE

## 3.1 Role as the primary object

A role is the central organisational unit of Paperclip.

Every evaluation must be associated with a role and a specific immutable configuration version.

## 3.2 Role structure

A role contains:

**Identity**
- Unique role ID.
- Role title.
- Job description.
- Organisation context.
- Location, when applicable.
- Employment type, when applicable.

**Requirements**
- Mandatory skills.
- Preferred skills.
- Experience requirements.
- Notice-period requirements.
- Role-specific requirements.
- Relevant evaluation criteria.

**Evaluation configuration**
- Evaluation strictness.
- Mandatory-condition rules.
- Scoring rubric.
- Scoring weights.
- Evidence requirements.
- Confidence requirements.

**Lifecycle**
- Draft.
- Active.
- Paused.
- Archived.

Optional fields remain optional unless required by a particular evaluation rule.

## 3.3 Role lifecycle

Draft → Active → Paused or Archived.

Rules:

- Draft roles cannot be used for evaluations.
- Only Active roles can be selected as the global active role.
- Paused roles can be explicitly reactivated.
- Archived roles can be restored.
- Creating a role does not change the active role.
- Pausing or archiving the active role clears the active assignment.
- No automatic replacement role is selected.
- Existing evaluation history remains associated with its original role.

## 3.4 Global active role

There is exactly one active role per recruiter across Paperclip.

The same role applies when the recruiter uses Naukri, LinkedIn Recruiter or another supported environment.

The active role is not independently configured per platform.

The active-role assignment is stored centrally and synchronised across environments.

## 3.5 Role configuration versioning

Published configurations are immutable.

Editing a role creates a proposed configuration. Applying the changes creates a new version.

An evaluation captures the configuration version at initiation.

Historical evaluations never change when a role is edited.

No automatic reassessment occurs after configuration changes.

The following must be versioned:

- Job description.
- Mandatory and preferred requirements.
- Experience requirements.
- Notice-period rules.
- Strictness.
- Scoring criteria and weights.
- Knockout conditions.
- Other evaluation-affecting settings.

The AI model and evaluation-engine version are recorded separately from the role configuration version.

---

# 4. EVALUATION ARCHITECTURE

## 4.1 Primary evaluation operation

An evaluation assesses transient candidate information against a captured role configuration.

The result must be structured, explainable and reproducible to the extent supported by the recorded engine and configuration versions.

## 4.2 Evaluation stages

1. Role requirement interpretation.
2. Candidate information extraction.
3. Mandatory-condition assessment.
4. Evidence assessment.
5. Relevant experience assessment.
6. Scoring.
7. Confidence assessment.
8. Verdict synthesis.
9. Result validation.
10. Persistence of the minimised evaluation result.

## 4.3 Mandatory versus preferred requirements

Mandatory requirements and preferred requirements are treated differently.

Mandatory requirements can produce knockout outcomes when explicitly configured.

Preferred requirements contribute to suitability but must never silently become mandatory.

Unknown information must remain distinguishable from a failed requirement.

Missing evidence must not automatically be treated as proof of absence.

## 4.4 Evaluation result contract

A completed evaluation contains:

- Evaluation ID.
- Role ID.
- Role configuration version.
- Evaluation timestamp.
- Evaluation engine version.
- Scoring rubric version.
- Overall score.
- Verdict.
- Confidence assessment.
- Mandatory requirement results.
- Preferred requirement results.
- Relevant experience assessment.
- Skill evidence assessment.
- Notice-period assessment, when applicable.
- Strengths.
- Gaps.
- Knockout reasons.
- Explanation and reasoning.
- Processing metadata that does not expose candidate identity.

## 4.5 Verdict categories

Initial categories:

- Strong Match.
- Match.
- Partial Match.
- Not Recommended.
- Insufficient Evidence.

Verdicts must be generated according to a defined rubric, not improvised by individual model responses.

A knockout failure cannot be concealed by a high weighted score.

Insufficient evidence must be an explicit outcome, not a forced positive or negative judgement.

## 4.6 Scoring

Use a consistent weighted scoring system.

Initial proposed dimensions:

- Relevant skills: 35%.
- Relevant experience: 30%.
- Technical depth and evidence: 20%.
- Role-specific requirements: 15%.

These weights are provisional starting defaults.

They must be calibrated using testing and recruiter feedback before being treated as reliable measures of hiring suitability.

Strictness affects evidence thresholds and uncertainty handling. It does not arbitrarily redefine what the score means.

---

# 5. PROFILE AUDIT ARCHITECTURE

Profile audit is a deeper assessment than initial candidate-card evaluation.

It examines:

- Career chronology.
- Career progression.
- Employment consistency.
- Relevant experience.
- Technology usage.
- Production experience versus keyword mentions.
- Technical depth.
- Project evidence.
- Strengths.
- Potential concerns.
- Areas requiring verification.
- Recommended interview questions.

The output must distinguish:

1. Evidence supported by the available profile.
2. Claims that have insufficient supporting evidence.
3. Potential inconsistencies.
4. Questions that require human verification.

Paperclip must not accuse candidates of dishonesty based on ambiguous or incomplete profile information.

Interview-question generation is part of the existing profile-analysis scope.

A complete candidate-facing AI interview system is not part of the currently established implementation scope.

---

# 6. PRIVACY AND DATA ARCHITECTURE

## 6.1 Core rule

Evaluate transiently. Persist the assessment, not the candidate profile.

## 6.2 Information that must not be persistently retained

- Candidate name.
- Email address.
- Phone number.
- Profile photograph.
- Profile URL.
- Platform-specific profile ID.
- Full candidate profile.
- Full CV.
- Candidate identity mappings.
- Any equivalent persistent identifier.

## 6.3 Information that may be persisted

- Evaluation ID.
- Role ID.
- Role configuration version.
- Evaluation score.
- Verdict.
- Structured reasoning.
- Non-identifying evidence summaries.
- Requirement assessment results.
- Confidence.
- Evaluation-engine version.
- Scoring-rubric version.
- Timestamp.
- Operational metadata.

Stored reasoning must not reproduce personal information from candidate profiles.

## 6.4 Processing safeguards

- Candidate information is processed only as necessary.
- Raw candidate data is not written to application logs.
- Candidate details are excluded from analytics and telemetry.
- Raw prompts and model responses containing candidate information are not persistently retained.
- Errors must not expose candidate information.
- Temporary processing data must be discarded after processing and any required transient retry operation.
- No identity mapping is maintained.

## 6.5 Retention

A 12-month retention period is the initial proposed product default, subject to legal review and organisational requirements.

Expired records must be deleted through a defined retention process.

Stored evaluations must be treated as potentially personal data until re-identification and legal assessments establish otherwise.

This architecture is privacy-oriented; it is not a declaration of legal compliance.

---

# 7. EVALUATION HISTORY AND ROLE INTELLIGENCE

## 7.1 Individual history

Every completed evaluation is accessible within its role.

Recruiters can inspect:

- Score.
- Verdict.
- Reasoning.
- Requirement assessment.
- Confidence.
- Original role configuration version.
- Evaluation-engine version.

Evaluation records are immutable.

## 7.2 Version-aware history

All role versions remain accessible.

Recruiters can filter by version.

Cross-version comparisons must be explicitly labelled.

Historical results are never silently recalculated using newer configurations or models.

## 7.3 Role intelligence

Aggregated analytical views may include:

- Score distributions.
- Mandatory requirement failure patterns.
- Preferred skill patterns.
- Common evidence gaps.
- Evaluation confidence patterns.
- Version comparisons.

Aggregates are separated by configuration version by default.

Cross-version analytics require explicit comparison and clear labelling.

Because candidate identities are not retained, Paperclip cannot calculate unique-candidate counts or guarantee candidate deduplication.

Small-group and re-identification risks must be considered before displaying aggregates.

---

# 8. DATA MODEL

The initial logical domain model consists of:

## Organisation
- organisation_id
- name
- status
- created_at

## User
- user_id
- organisation_id
- authentication_reference
- role/permission assignments
- status

## Role
- role_id
- organisation_id
- title
- lifecycle_status
- created_by
- created_at
- updated_at

## RoleConfigurationVersion
- configuration_version_id
- role_id
- version_number
- configuration_payload
- rubric_version
- created_by
- created_at
- published_at

## ActiveRoleAssignment
- user_id
- role_id
- assigned_at
- assignment_version

One active-role assignment per recruiter.

## Evaluation
- evaluation_id
- role_id
- configuration_version_id
- evaluation_status
- evaluation_result
- engine_version
- rubric_version
- confidence
- created_at
- completed_at
- retention_expiry

No candidate identity fields.

## AuditEvent
- event_id
- organisation_id
- actor_id
- event_type
- affected_object
- timestamp
- non-sensitive event metadata

## DeletionEvent
- deletion_id
- object_type
- object_id
- deletion_reason_category
- requested_at
- completed_at

The physical schema may evolve, but these domain boundaries must be preserved.

---

# 9. SYSTEM ARCHITECTURE

## 9.1 Architectural style

Use a modular monolith initially.

Do not introduce microservices without demonstrated technical need.

## 9.2 Technology direction

- Backend: Existing .NET 10 Minimal API.
- Database: PostgreSQL.
- Web application: React and TypeScript.
- Extension: Existing Chrome Manifest V3 implementation.
- AI provider: Existing Gemini integration behind an abstract evaluation-provider interface.
- Authentication: Managed identity provider.
- API: Versioned shared contracts.

## 9.3 Backend modules

1. Authentication and authorisation.
2. Organisation management.
3. Role management.
4. Role configuration versioning.
5. Active-role management.
6. Evaluation orchestration.
7. Profile analysis.
8. Evaluation persistence.
9. History retrieval.
10. Role intelligence.
11. Retention and deletion.
12. Audit and operational monitoring.

## 9.4 API responsibility boundaries

The backend must expose distinct contracts for:

- Authentication and session management.
- Role creation and retrieval.
- Role configuration editing.
- Configuration publication.
- Role activation and lifecycle transitions.
- Active-role retrieval.
- Candidate evaluation.
- Profile audit.
- Evaluation history retrieval.
- Version-aware analytics.
- Retention and deletion operations.

The existing endpoints should be reconciled with these contracts rather than discarded without reason.

---

# 10. INTERACTION AND STATE ARCHITECTURE

The following states must be represented explicitly.

## Role states
- Draft.
- Active.
- Paused.
- Archived.

## Configuration states
- Current published version.
- Proposed changes.
- Newly published version.

## Evaluation states
- Requested.
- Processing.
- Completed.
- Failed.
- Cancelled, if supported.

## Authentication states
- Authenticated.
- Expired.
- Unauthenticated.
- Unavailable.

## Required exceptional behaviour

- No active role: explicit activation or creation path.
- Role switched elsewhere: refresh shared context.
- Role edited during evaluation: preserve the captured version.
- Duplicate request: idempotency protection.
- Incomplete candidate data: partial result with uncertainty.
- AI provider failure: report failure, never fabricate results.
- Configuration conflict: detect and prevent silent overwrites.
- Archived role: preserve history and prohibit new evaluations.
- Expired authentication: request reauthentication.

All important operations must have clear loading, success, empty, error and unavailable states.

---

# 11. WEB APPLICATION FUNCTIONAL STRUCTURE

The initial functional areas are:

## Overview
- Active role summary.
- Configuration summary.
- Evaluation activity.
- Role intelligence highlights.

## Role definition
- Role identity.
- Job description.
- Requirements.
- Evaluation settings.
- Configuration versions.

## Evaluations
- Individual evaluation history.
- Results and reasoning.
- Version filters.
- Cross-version comparisons.

## Intelligence
- Aggregate patterns.
- Requirement trends.
- Evidence patterns.
- Version-aware analysis.

## Role management
- Create role.
- Switch active role.
- Pause.
- Archive.
- Restore.

These are functional destinations, not final navigation labels or screen designs.

---

# 12. EXTENSION FUNCTIONAL STRUCTURE

The extension is responsible for:

1. Platform identification.
2. Authentication state.
3. Global active-role retrieval.
4. Candidate information extraction.
5. Evaluation initiation.
6. In-page result presentation.
7. Detailed profile audit initiation.
8. Profile audit result presentation.
9. Error and recovery behaviour.
10. Navigation to the web application.

The extension must not independently maintain role configurations.

The backend is authoritative for role state and evaluation configuration.

---

# 13. FUTURE CAPABILITY BOUNDARIES

The architecture should permit expansion without making future capabilities dependencies of the core product.

Potential modules:

- Boolean search generation.
- AI first-round interviews.
- Outreach.
- Additional recruitment platform integrations.
- Team-level workflows.

Existing Boolean search generation is a backend capability whose user-facing workflow requires reconciliation.

Interview-question generation exists in profile analysis. A complete candidate-facing interview experience does not.

Outreach capabilities remain future scope until their exact workflows and implementation requirements are established.

---

# 14. NON-FUNCTIONAL REQUIREMENTS

## Security
- Organisation-level data isolation.
- Server-side authorisation.
- Secure authentication.
- Least-privilege access.
- Secure secrets management.
- No sensitive candidate information in logs.

## Reliability
- Idempotent evaluation initiation.
- Safe retries.
- Explicit failure states.
- No silent configuration conflicts.
- Consistent role synchronisation.

## Maintainability
- Modular backend boundaries.
- Versioned API contracts.
- Explicit evaluation schemas.
- Automated tests for role and evaluation invariants.
- Provider-independent AI integration.

## Explainability
- Every verdict has supporting reasoning.
- Every score has a defined rubric.
- Unknown and failed requirements are distinguishable.
- Confidence and evidence limitations are visible.

## Extensibility
- New recruitment platforms can be integrated without changing the core role model.
- New AI providers can be introduced without rewriting product workflows.
- New evaluation dimensions can be added through versioned configurations.

---

# 15. IMPLEMENTATION SEQUENCE

## Phase 1 — Foundation
- Database.
- Authentication.
- Organisation isolation.
- Role domain.
- Role lifecycle.
- Configuration versioning.
- Active-role assignment.

## Phase 2 — Evaluation core
- Evaluation contracts.
- Scoring rubric.
- Mandatory-condition logic.
- Confidence assessment.
- Result validation.
- Privacy minimisation.
- Evaluation persistence.

## Phase 3 — Extension integration
- Shared authentication.
- Global role retrieval.
- Role synchronisation.
- Evaluation integration.
- Profile audit integration.
- Error and recovery states.

## Phase 4 — Web application
- Active-role workspace.
- Role creation and management.
- Configuration editing.
- Evaluation history.
- Role intelligence.

## Phase 5 — Validation
- Functional testing.
- Privacy and security testing.
- Scoring calibration.
- Cross-platform consistency.
- Performance testing.
- Accessibility testing.

## Phase 6 — Release preparation
- Deployment.
- Monitoring.
- Retention jobs.
- Operational documentation.
- User-facing privacy documentation.

---

# 16. ACCEPTANCE PRINCIPLES

The architecture is not considered successfully implemented unless:

1. A recruiter can create and configure a role.
2. A recruiter can explicitly activate a role.
3. The same active role is used across Paperclip environments.
4. Role changes create immutable configuration versions.
5. Evaluations remain associated with their original role version.
6. Candidate identity information is not persistently stored.
7. Evaluations produce structured and explainable results.
8. Historical results can be retrieved without candidate identity.
9. Role intelligence is version-aware.
10. Failed and incomplete operations are represented honestly.
11. The extension and web application share authoritative application state.
12. No unsupported candidate or recruitment workflow is introduced.

---

# 17. GOVERNING PRODUCT PRINCIPLE

Paperclip exists to improve the quality and efficiency of hiring assessments before recruiters invest further resources in candidates.

The role defines the context.

The evaluation produces the assessment.

The result provides the explanation.

The recruiter retains the decision.

Every feature, interface, system component and future expansion must justify its existence against this principle.

**This document is the central architectural baseline for Paperclip.**

Changes to it must be deliberate, documented and reflected in dependent specifications.
