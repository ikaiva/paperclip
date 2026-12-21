# Open Decisions and Assumptions

Only items requiring product-owner, legal, or empirical validation are listed. Routine engineering decisions were resolved in the blueprint.

## Decisions requiring human validation

| ID | Decision | Why it needs human input | Impact |
|---|---|---|---|
| D1 | Canonical master-spec filename (`MASTER_SPEC.md` vs `PAPERCLIP_MASTER_SPEC.md`) | Repo naming/governance ownership | Confusion in future audits/implementation |
| D2 | Managed identity provider (Entra ID/Auth0/Cognito/other) and tenant model | Commercial/security/IT constraint | Auth implementation, token claims, rollout |
| D3 | Legal basis, notice/consent, and DPDP/other-jurisdiction obligations for processing candidate data | Legal determination | Product copy, lawful processing, contracts |
| D4 | Retention period (12-month default provisional) | Legal/product policy | DB retention job, privacy docs |
| D5 | Gemini data-processing terms, region, retention/training settings | Vendor/legal/procurement | Provider adapter, DPA, go-live |
| D6 | Allow dev-only BYOK in non-production builds? | Security/product decision | Developer ergonomics vs secret hygiene |
| D7 | Scoring-weight calibration method and acceptance threshold | Empirical hiring-quality validation | Rubric constants, verdict confidence |
| D8 | Boolean search generation in v1 scope (extension/web/both) | Product priority | API/UI scope |
| D9 | Production hosting/secret-management/log platform | Infra/org constraint | Deployment, observability, secrets |
| D10 | Minimum aggregate cohort threshold for intelligence (proposed >=10) | Privacy/legal risk appetite | Analytics suppression rules |

## Assumptions to validate

| ID | Assumption | Validation method | If false |
|---|---|---|---|
| A1 | No production DB/data exists to migrate | confirm deployments | add data migration plan |
| A2 | Gemini can produce schema-valid JSON most of the time | spike + contract tests | add repair/retry/fallback model |
| A3 | Naukri/LinkedIn DOM selectors will drift frequently | monitor fixtures | selector versioning and maintenance plan |
| A4 | Extension host permissions can be narrowed without breaking workflows | test on real pages | staged permission minimisation |
| A5 | Single-tenant-per-org model is sufficient for v1 | product confirmation | adjust user-org membership model |
| A6 | Synchronous evaluation latency is acceptable | latency measurement | add async job/polling |
| A7 | Minimized evidence summaries can avoid re-identification in most cases | privacy review/red-team | stricter templating/suppression |
