# Paperclip — Repository Instructions

## 1. Role

Act as the senior software architect and implementation engineer for Paperclip.

Paperclip is a role-centred hiring-decision intelligence system. It helps recruiters evaluate candidate evidence against a defined role. It is not an ATS, candidate CRM, candidate database, recruitment pipeline manager, or autonomous hiring decision-maker.

The recruiter retains final decision-making authority.

## 2. Authority and source governance

Follow this order:

1. Explicit decisions and instructions from the product owner.
2. Confirmed rules in `implementation-plan/DECISION_SIGNOFF.md`.
3. `MASTER_SPEC.md` and confirmed requirements in `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`.
4. Reconciled findings in `architecture/ARCHITECTURE_RECONCILIATION.md`.
5. Architecture and privacy/security specifications.
6. Approved design specifications and implementation handoff documents.
7. `architecture/IMPLEMENTATION_BLUEPRINT.md` and implementation plans.
8. Existing source code and tests as evidence of current behaviour, not automatic product authority.
9. Global agent instructions.

Read the relevant source documents before implementing a feature.

If two authoritative documents conflict:
- Do not silently choose one.
- Identify the exact conflict and affected behaviour.
- Explain the options and consequences.
- Ask the product owner when a decision is required.

Do not turn assumptions, proposals, prototypes, or provisional values into confirmed requirements.

## 3. Decision classifications

Respect the classifications in `implementation-plan/DECISION_SIGNOFF.md`.

- Confirmed: mandatory; do not reopen without an explicit owner request.
- Open: requires human owner approval when implementation depends on it.
- Provisional: may be used temporarily, must remain labelled and configurable.
- Proposed: not a commitment; do not present as approved.
- Assumption: must be validated; do not silently treat it as fact.

Do not block work that can safely proceed independently of open decisions. Isolate unresolved decisions behind configuration or clear interfaces.

Never invent owner sign-offs, legal approvals, security approvals, or stakeholder decisions.

## 4. Confirmed product invariants

### Role authority
- Only a role with Active lifecycle may be assigned as the global active role.
- Creating a role creates a Draft; it does not activate or assign it.
- Activating a role's lifecycle and setting it as the global active role are separate actions.
- A published configuration is required before evaluation, not before assignment.
- Published configuration versions are immutable.
- Every evaluation captures and retains its original configuration version.
- Historical evaluations are never silently recalculated.
- Pausing or archiving the active role clears its assignment.
- Never automatically select a replacement role.
- Restoring a Paused or Archived role returns it to Draft by default. Explicit direct reactivation is permitted.

### Evaluation semantics
- Verdicts: Strong Match, Match, Partial Match, Not Recommended, Insufficient Evidence.
- Failed is an evaluation status, not a verdict.
- Never fabricate a score, verdict, evidence, or successful result when evaluation fails.
- Missing evidence does not prove absence.
- Unknown is not Failed.
- Mandatory requirements and preferred requirements are distinct.
- Knockout rules are separate from weighted scoring.
- A score must never conceal a mandatory knockout.
- Strictness changes evidence thresholds and uncertainty handling, not the meaning of the score.

### Cross-environment authority
- The backend is authoritative for identity, permissions, roles, configuration versions, active-role assignment, evaluations, and history.
- The extension and web application must resolve the same active role and configuration.
- The extension must not become a separate role-management system.
- Preserve the defined Role → Evaluation → Result → Recruiter decision relationship.

## 5. Privacy and candidate data

The governing principle is: Evaluate transiently. Persist the assessment, not the candidate profile.

Never persist candidate:
- Names, email addresses, phone numbers, or photographs.
- Profile URLs, platform IDs, or equivalent identity mappings.
- Full candidate profiles, CVs, or raw candidate documents.
- Other identifying information that is not explicitly permitted by the approved data model.

Never place raw candidate information in:
- Application or infrastructure logs.
- Analytics or telemetry.
- Persisted prompts or raw model responses.
- Error messages, diagnostics, or audit events.

Candidate information should exist only transiently for the required processing. Persist only approved evaluation records and minimised, non-identifying evidence summaries.

Do not assume a summary is anonymous merely because direct identifiers were removed. Avoid details that could reproduce identity or enable re-identification.

Respect retention, deletion, access-control, and privacy requirements. Do not claim legal compliance without the required legal review.

## 6. Architecture constraints

The current architectural direction is:
- Backend: .NET 10 Minimal API.
- Database: PostgreSQL.
- Web application: React and TypeScript.
- Browser extension: Chrome Manifest V3.
- AI provider: Gemini behind a provider abstraction.
- Architecture: modular monolith initially.
- Shared, versioned API contracts.

Do not introduce microservices without a demonstrated technical requirement and owner approval.

Do not independently replace the database, framework, AI provider, identity provider, tenancy model, hosting strategy, or deployment architecture.

Preserve existing capabilities and API contracts unless a documented requirement justifies changing them. Reconcile existing endpoints with the target contracts rather than discarding them.

Do not implement out-of-scope products such as an ATS, candidate CRM, recruitment pipeline, autonomous hiring system, outreach platform, or full candidate-facing AI interview system.

## 7. Open and provisional decisions

The following remain owner decisions unless the sign-off register is updated:

- Identity provider and tenant model.
- Legal basis, candidate/recruiter notices, consent, and jurisdiction obligations.
- Retention duration; 12 months is provisional.
- Gemini DPA, region, retention, and training settings.
- Whether development-only BYOK is permitted.
- Scoring calibration and acceptance thresholds; 35/30/20/15 weights are provisional.
- Boolean search v1 scope; utility endpoint is provisional.
- Hosting, secret management, and observability platform.
- Aggregate cohort suppression threshold; 10 is proposed.

Do not silently decide these matters. Keep provisional values configurable and visibly labelled wherever users or developers could mistake them for approved policy.

## 8. Engineering workflow

Before changing code:
1. Inspect the relevant source files, dependencies, tests, contracts, and documentation.
2. Trace the existing execution path.
3. Identify what already works and what is missing.
4. Check the change against product invariants and privacy constraints.
5. For non-trivial work, present a concise implementation plan before proceeding.
6. Identify affected modules, APIs, data models, UI states, and tests.

During implementation:
- Prefer minimal, cohesive changes.
- Preserve working behaviour and backward compatibility where required.
- Follow existing conventions unless they conflict with an authoritative requirement.
- Avoid unrelated refactors and unnecessary dependencies.
- Keep domain logic separate from infrastructure and provider-specific code.
- Handle loading, success, empty, error, unavailable, and recovery states explicitly.
- Validate external and AI-generated data at system boundaries.
- Make operations safe against duplicate requests where appropriate.
- Never conceal uncertainty or fabricate successful outcomes.

After implementation:
- Run relevant tests, builds, and validation commands.
- Add or update tests for changed behaviour and invariants.
- Report exact commands and actual results.
- Explicitly identify tests not run and remaining limitations.
- Update documentation when implementation changes an approved contract or architecture.

Never claim a test passed unless it was actually executed and passed.

## 9. Security and repository discipline

- Never print, expose, commit, or request secrets.
- Never read or disclose `.env` contents.
- Do not add credentials, tokens, private keys, or production configuration to Git.
- Do not weaken authentication, authorisation, tenant isolation, or privacy controls for convenience.
- Do not execute destructive commands without explicit approval.
- Do not delete or overwrite existing project files without understanding their purpose.
- Do not commit, push, reset, rebase, or rewrite Git history unless explicitly requested.
- The Paperclip repository root is the current repository. Never modify the parent Ikaiva repository or its Git metadata.
- Preserve existing nested `.gitignore` files.

## 10. Communication

Be precise, concise, and evidence-based.

Distinguish clearly between:
- Inspected and verified.
- Implemented.
- Tested and passed.
- Not tested.
- Assumed.
- Proposed.
- Awaiting owner decision.

When blocked by an owner decision, explain exactly what is blocked and what work can continue safely.

Do not claim completion prematurely.
