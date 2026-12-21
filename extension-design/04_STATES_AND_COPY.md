# 04 States and Copy

**Status:** Canonical state/copy spec for extension surfaces (popup, badge, trigger, modal).  
**Canonical sources:** `MASTER_SPEC.md` (2.1, 9-10, 12), `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`, `architecture/DATA_AND_API_CONTRACTS.md`, `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`, `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `design/08_DESIGN_SYSTEM.md`.

## 1. How to use this file

- Use these state names and user-facing strings across popup and in-page UI.
- Do not invent new verdict labels or overload "Failed".
- Mark any non-canonical addition as `[Proposal]` or `[Open decision D#]`.

## 2. Canonical state inventory

### 2.1 Authentication

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Authenticated | Valid session | "Signed in" | Continue |
| Expired | Session expired | "Your session expired. Sign in again to continue." | `Sign in` |
| Unauthenticated | No session | "Sign in to Paperclip to evaluate candidates against your global active role." | `Sign in` |
| Unavailable | Auth service cannot be reached/verified | "Paperclip can't verify your sign-in right now. Try again." | `Retry` |

### 2.2 Active role

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Loading | Fetching active role | "Loading active role..." | None |
| Loaded (Active) | Usable active role available | "Global active role" | Evaluate/audit |
| No active role | No assignment | "No active role is selected. Create or activate a role in the web app." | `Open web app` |
| Unavailable | Backend read failed | "Paperclip couldn't load your active role." | `Retry` |
| Unusable | Paused/archived/draft assignment edge case | "The active role can't be used for evaluation right now." | `Open web app` |

### 2.3 Configuration version

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Loaded | Published version known | "Configuration v{N}" | Continue |
| Missing published config | Role exists but no usable published version | "This role has no published configuration version. Publish a configuration in the web app before evaluating." | `Open web app` |
| Version mismatch/conflict | Client context stale | "The role configuration changed. Refresh shared context and try again." | `Refresh shared context` |
| Unknown | Not loaded yet | "Configuration version unavailable." | Retry/refresh |

### 2.4 Platform

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Supported: Naukri | Supported Naukri page | "Naukri — supported" | Card/profile actions |
| Supported: LinkedIn Recruiter | Supported LinkedIn page | "LinkedIn Recruiter — supported" | Profile audit action |
| Unsupported | Not a supported evaluation surface | "This page isn't supported for Paperclip evaluation." | `Open web app` |
| Unknown | Detection failed | "Paperclip couldn't identify this page." | Refresh/open web |

### 2.5 Evaluation (candidate card)

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Idle | Ready/no run yet | "Ready to evaluate visible candidates." | `Evaluate visible candidates` |
| Requested | Request accepted/submitting | "Evaluation requested..." | Wait |
| Processing | Running | "Evaluating against {Role} — v{N}..." | Wait |
| Completed | Structured result available | "Evaluation complete." | View details |
| Failed | Processing failed | "Evaluation failed. No score or verdict was fabricated." | `Retry` |
| Cancelled | User/system cancelled (if supported) | "Evaluation cancelled." | `Run again` |

### 2.6 Profile audit

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Idle | Ready | "Ready to run profile audit." | `Run profile audit` |
| Requested | Submitted | "Profile audit requested..." | Wait |
| Processing | Running | "Running profile audit against {Role} — v{N}..." | Wait |
| Completed | Result available | "Profile audit complete." | View details |
| Failed | Processing failed | "Profile audit failed. No score or verdict was fabricated." | `Retry` |
| Incomplete data | Required inputs missing | "There isn't enough profile information to run this audit." | Show missing inputs |

### 2.7 Role-switch elsewhere

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Current | Local context matches backend | No banner | None |
| Changed elsewhere | Assignment changed in web/another surface | "Your active role changed elsewhere. Refresh shared context before evaluating." | `Refresh shared context` |
| Refreshing | User requested refresh | "Refreshing shared context..." | Wait |
| Refresh failed | Refresh failed | "Couldn't refresh shared context." | `Retry` |

### 2.8 Provider failure / availability

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Available | Provider reachable | No banner | Continue |
| Unavailable | Provider/backend AI call failed | "The evaluation service is unavailable right now. No score or verdict was fabricated." | `Retry` |
| Rate limited | Too many requests | "Too many requests right now. Wait a moment and try again." | `Retry` |
| Timeout | Request timed out | "The evaluation took too long to complete. No score or verdict was fabricated." | `Retry` |

### 2.9 Incomplete data

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Sufficient | Minimum payload present | No banner | Continue |
| Incomplete | Missing required extracted fields | "Some required candidate information is missing: {missingFields}." | Review page / try profile audit |
| Insufficient evidence (result) | Completed evaluation but evidence too limited | Verdict: `Insufficient Evidence` | Review evidence gaps |

### 2.10 Duplicate / idempotency

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| New request | No in-flight duplicate | None | Submit |
| In-flight | Same action already running | "Evaluation is already in progress." | Wait |
| Duplicate prevented | Same idempotency key reused safely | No user-facing error; show existing result/loading | Show current state |
| Conflict | Conflicting stale request | "This request is out of date. Refresh shared context and try again." | `Refresh shared context` |

### 2.11 Archived/paused role

| State | Meaning | Primary copy | Action |
|---|---|---|---|
| Active | Usable | No banner | Continue |
| Paused | Previously active role paused | "The active role was paused. Select or activate another role in the web app." | `Open web app` |
| Archived | Previously active role archived | "The active role was archived. Existing evaluation history is preserved in the web app." | `Open web app` |
| Draft | Not evaluatable | "Draft roles can't be used for evaluation." | `Open web app` |

## 3. Exact user-facing copy strings

### 3.1 Global/action copy

| Key | String |
|---|---|
| `app.name` | `Paperclip` |
| `app.tagline` | `Hiring-decision intelligence` |
| `action.signIn` | `Sign in` |
| `action.retry` | `Retry` |
| `action.refreshSharedContext` | `Refresh shared context` |
| `action.openWebApp` | `Open web app` |
| `action.manageRoleInWeb` | `Manage role in web app` |
| `action.evaluateVisibleCandidates` | `Evaluate visible candidates` |
| `action.runProfileAudit` | `Run profile audit` |
| `action.viewDetails` | `View details` |
| `action.close` | `Close` |
| `action.cancel` | `Cancel` |
| `label.globalActiveRole` | `Global active role` |
| `label.configurationVersion` | `Configuration v{N}` |
| `label.noScoreOrVerdictFabricated` | `No score or verdict was fabricated.` |
| `label.finalDecision` | `The recruiter makes the final decision.` |
| `label.notRecalculated` | `This result was not recalculated.` |

### 3.2 Status copy

| Key | String |
|---|---|
| `auth.expired` | `Your session expired. Sign in again to continue.` |
| `auth.unauthenticated` | `Sign in to Paperclip to evaluate candidates against your global active role.` |
| `auth.unavailable` | `Paperclip can't verify your sign-in right now. Try again.` |
| `role.none` | `No active role is selected. Create or activate a role in the web app.` |
| `role.unusable` | `The active role can't be used for evaluation right now.` |
| `role.switchedElsewhere` | `Your active role changed elsewhere. Refresh shared context before evaluating.` |
| `config.missingPublished` | `This role has no published configuration version. Publish a configuration in the web app before evaluating.` |
| `config.conflict` | `The role configuration changed. Refresh shared context and try again.` |
| `platform.unsupported` | `This page isn't supported for Paperclip evaluation.` |
| `eval.processing` | `Evaluating against {Role} — v{N}...` |
| `eval.failed` | `Evaluation failed. No score or verdict was fabricated.` |
| `audit.processing` | `Running profile audit against {Role} — v{N}...` |
| `audit.failed` | `Profile audit failed. No score or verdict was fabricated.` |
| `data.incomplete` | `There isn't enough candidate information to run this evaluation.` |
| `data.incompleteProfile` | `There isn't enough profile information to run this audit.` |
| `provider.unavailable` | `The evaluation service is unavailable right now. No score or verdict was fabricated.` |
| `provider.rateLimited` | `Too many requests right now. Wait a moment and try again.` |
| `provider.timeout` | `The evaluation took too long to complete. No score or verdict was fabricated.` |

### 3.3 Evidence copy

| Key | String |
|---|---|
| `evidence.supported` | `Supported` |
| `evidence.partiallySupported` | `Partially supported` |
| `evidence.missing` | `Missing evidence` |
| `evidence.contradicted` | `Contradicted` |
| `evidence.missingNote` | `No supporting evidence found in the available input. This is not a confirmed absence.` |
| `evidence.insufficient` | `Insufficient evidence` |
| `evidence.unknown` | `Unknown` |

## 4. Confirmed vs proposal labels

| Item | Label | Status |
|---|---|---|
| Verdicts: Strong Match / Match / Partial Match / Not Recommended / Insufficient Evidence | Verdict | **Confirmed** |
| Failed is status, not verdict | Status | **Confirmed** |
| Auth states: Authenticated / Expired / Unauthenticated / Unavailable | Auth | **Confirmed** |
| "Refresh shared context" for role-switch elsewhere | Copy/action | **Confirmed** |
| Confidence scale High / Medium / Low / Unknown | Confidence | **[Proposal]** |
| Small-cohort suppression >=10 | Privacy/analytics | **[Proposal]** |
| Dev-only BYOK | Security/setup | **[Open decision D6]** |
| Identity provider and extension auth mechanics | Auth implementation | **[Open decision D2]** |
| Retention period 12 months | Data retention | **[Provisional]** (D4 validation) |
| Batch evaluation from popup, progressive badges | Interaction | **[Proposal]** |
| In-memory session-only last result cache | Local behavior | **[Proposal]** |

## 5. Terminology do / don't

| Do | Don't |
|---|---|
| Active role | Selected JD / current JD / local role |
| Configuration version (`vN`) | Latest config / current config (without version) |
| Evaluation | Match check / score check (as product object name) |
| Profile audit | Deep scan / background check |
| Verdict | AI decision / final decision |
| Confidence | Accuracy (unless explicitly defined) |
| Mandatory requirement | Must-have (unless UI also shows canonical term) |
| Preferred requirement | Nice-to-have only (without canonical term) |
| Evidence status | Proof status |
| Missing evidence | Missing skill / no skill / failed skill |
| Insufficient Evidence | Not enough data (as verdict label) |
| Failed (status) | Failed (verdict) |
| Knockout rule | Auto-reject rule (unless explained as configured rule) |
| Refresh shared context | Resync magic / auto-fix |
| Role intelligence | Candidate analytics / talent pool analytics |

## 6. Cross-surface parity with website

| Concept | Extension must show | Website must show | Parity rule |
|---|---|---|---|
| Active role | Global active role title/status | Global active role workspace | Same role identity and status. |
| Configuration version | `vN` used for evaluation | `vN` history/detail | Same version ID/number; never "latest" ambiguity. |
| Verdicts | Canonical 5 verdicts | Canonical 5 verdicts | Identical labels. |
| Failed | Status only | Status only | Never in verdict filter/list as verdict. |
| Evidence | Supported/Partially supported/Missing evidence/Contradicted | Same | Identical labels and meaning. |
| Missing vs failed | Missing evidence note | Missing evidence note | No conversion to failure. |
| Role switch | "Refresh shared context" | Active role changed / context refresh behavior | Same user mental model. |
| Role intelligence | Link/label only | Full destination | Same term; extension doesn't rename. |
| Privacy | No candidate identity persisted | Same policy | No conflicting claims. |
| Final decision | Recruiter decides | Recruiter decides | Same product boundary. |

## 7. Small but important rules

- Never show candidate name, email, phone, photo, profile URL, or platform candidate ID in stored UI.
- Never show a score/verdict when status is Failed.
- Never auto-select a role.
- Never combine aggregate counts across config versions without explicit comparison labels (web intelligence; extension should not show such aggregates).
- Use "Insufficient Evidence" as a verdict only when evaluation completed.
- Use "Incomplete data" when inputs are missing before/for execution.
