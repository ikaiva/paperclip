# 01 — Experience Architecture

**Status:** Stage 1 (Experience Architecture) — draft for review  
**Scope:** Paperclip website (primary). The extension is a confirmed product environment (Naukri, LinkedIn Recruiter); detailed extension UX design is a later phase. The website must inherit the same product model, states, terminology, and design patterns.  
**Sources:** `MASTER_SPEC.md` (canonical product baseline), `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`, `architecture/ARCHITECTURE_RECONCILIATION.md`, `architecture/DATA_AND_API_CONTRACTS.md`, `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`, `architecture/DEFINITIVE_SYSTEM_ARCHITECTURE.md`, existing extension brand tokens (`Naukri_Automation/naukri-extension/colors.css`, `typography.css`), existing extension UI (`popup.html/js`).  
**Non-invention rule:** Only confirmed requirements are treated as committed. Items marked **[Proposal]** are design proposals; items marked **[Future]** are outside current website design scope.

---

## 1. Design mandate

Paperclip is a precise, trustworthy professional instrument for recruiters. The website is the central workspace where a recruiter defines the hiring role, understands evaluation outcomes, and inspects role-level patterns. The extension is the contextual execution environment where evaluations happen inside recruitment platforms.

The website must make the product relationship tangible:

**Role → Evaluation → Result → Recruiter decision**

### Experience principles (governing rules)

| Principle | Decision | Reason | Applied as |
|---|---|---|---|
| Role is the anchor | The active role is the default context for the website. | Confirmed: role is primary organising principle; web opens into globally active role. | App opens to Active Role Workspace. Role switcher is global but secondary. |
| Clarity before density | Show state, meaning, and next action before charts/counts. | Recruiters need to understand "what is happening" quickly. | Workspace leads with role status/config/evaluation summary, not dashboard widgets. |
| Evidence over decoration | Every score/verdict links to evidence, gaps, and uncertainty. | Confirmed: explainability over unexplained scores. | No score without a reason path; no decorative charts. |
| Uncertainty is explicit | Missing evidence, unknown, and failed are distinct states. | Confirmed evaluation philosophy. | Separate visual/label system for Supported / Missing evidence / Failed / Unknown / Insufficient evidence. |
| Human authority | AI output is an assessment, not a decision. | Confirmed. | Copy and UI avoid "hire/reject candidate" language; use the confirmed verdict categories (Strong Match / Match / Partial Match / Not Recommended / Insufficient Evidence) and "Recruiter decision" context. |
| Progressive disclosure | Default view answers the immediate question; detail is one step away. | Prevents cognitive overload. | Workspace shows summaries; evaluation detail page holds full evidence. |
| Safe, explicit actions | Destructive/state-changing actions are named and confirmed. | Prevents accidental role/config damage. | Set active/switch/activate lifecycle/pause/archive/publish/discard require explicit confirmation with consequences. |
| Version truthfulness | Historical results are immutable and version-pinned. | Confirmed. | Version badge on every evaluation; comparison labels; no silent recalculation. |
| Privacy by absence | The UI never implies candidate identity storage. | Confirmed privacy model. | No candidate name/photo/profile URL fields; evaluations are identified by evaluation ID/time/contextual metadata only. |
| Shared ecosystem | Website and extension use same terms, states, and role model. | Confirmed shared environment; extension UX design is a later phase. | Shared vocabulary: Active role, Configuration version, Evaluation, Verdict, Confidence, Insufficient evidence. |

---

## 2. User journey

### 2.1 Journey map (end-to-end)

```mermaid
flowchart TD
    A[Arrive at Paperclip] --> B{Authenticated?}
    B -- No --> C[Sign in]
    C --> D{Org/user context available?}
    B -- Yes --> D
    D -- No --> E[Account/access problem state]
    D -- Yes --> F{Has globally active role?}
    F -- No --> G[No active role state]
    G --> H[Create role]
    G --> I[Select existing role]
    H --> J[Configure role draft]
    J --> K[Publish configuration version]
    K --> L[Activate lifecycle Draft → Active]
    I --> Q[Set role as active]
    L --> Q
    F -- Yes --> M[Active Role Workspace]
    Q --> M
    M --> N[Review evaluations]
    N --> O[Open evaluation detail]
    M --> P[Review role intelligence]
    M --> Q[Edit role configuration]
    Q --> R[Publish new version]
    R --> M
    M --> S[Switch active role]
    S --> M
    M --> T[Pause / Archive role]
    T --> G
    M --> U[Account & privacy controls]
```

### 2.2 Journey stages

| Stage | User goal | Entry point | System behaviour | Exit |
|---|---|---|---|---|
| First-time arrival | Understand what to do | Direct URL / app launch | Auth check, then route to active role or no-active-role state | Sign-in or workspace/setup |
| Authentication | Access account securely | Sign-in screen | Managed IdP flow; return to intended destination | Authenticated app shell |
| No active role | Start using Paperclip | Post-auth routing / cleared assignment | Explain no active role; offer Create role or Set an existing role as active | Role creation or assignment |
| Role creation | Define a new hiring role | No-active-role CTA / Role management | Create Draft role; do not activate lifecycle or assign globally | Draft role configuration |
| Role configuration | Specify what "good" means | Role setup/config screen | Edit draft/proposed config; validate required fields | Publishable draft |
| Publication | Make configuration usable | Config screen | Publish immutable version (v1, v2...) | Published version available |
| Set active role | Make role the global working context | Role management/config summary | Confirm and set active-role assignment (backend authoritative) | Active Role Workspace |
| Active-role workspace | Understand role state quickly | Default app route | Show role, config, evaluation summary, next actions | Detail/history/intel/config actions |
| Evaluation history | Inspect past evaluations | Workspace/history nav | Version-aware list/filter | Evaluation detail |
| Evaluation detail | Understand one result | History row / recent evaluation | Full explainable result, pinned to original version | Back to history/workspace |
| Role intelligence | See patterns across evaluations | Workspace/intel nav | Version-aware aggregates; small-group safeguards | Workspace/config action |
| Role editing/version change | Update hiring criteria | Workspace/manage config | New draft/proposed change; publish creates new version; no reassessment | New active config version |
| Role switching | Move to another role | Global role switcher | Explicit switch confirmation; updates global active role | New workspace context |
| Pause/archive/reactivate | Manage lifecycle | Role management | Pause/archive clears active assignment; reactivate requires explicit action | No-active-role or workspace |
| Account/privacy controls | Manage account/data settings | Global settings | Account, org, retention/privacy information, data controls | Return to prior context |

---

## 3. Application states

### 3.1 Global app states

| State | Trigger | User sees | Primary action | Recovery/next |
|---|---|---|---|---|
| Loading | Route/data fetch in progress | Skeleton/layout shell with context label | Wait | Resolves to content/empty/error |
| Authenticated | Valid session | App shell + role context | Continue work | Normal use |
| Authentication expired | Token expired/401 | Calm re-auth prompt preserving destination | Sign in again | Return to intended page |
| Authentication unavailable | Identity provider unreachable | Explain that sign-in is temporarily unavailable | Retry | Return to intended page after recovery |
| Permission denied | 403 | Access denied with org/role context | Go to active role / contact admin [Proposal] | Safe navigation |
| Network unavailable | Offline/network failure | Non-destructive error, retry | Retry | Reload data |
| Data unavailable | 5xx/unexpected | Error state with trace/reference | Retry / return to workspace | Support path |

### 3.2 Role-context states

| State | Trigger | User sees | Primary action | Notes |
|---|---|---|---|---|
| First-time setup | New user/org, no roles | Welcome + "Create your first role" | Create role | No silent defaults |
| No active role | No assignment or active role cleared | Explicit no-active-role screen | Set an existing role as active or create a role | Must not auto-pick |
| Active role | Assignment points to Active role | Active Role Workspace | Review/act | Default landing |
| Role switched elsewhere | Shared assignment changed in another environment | Refresh prompt with current role context | Refresh shared context | Required exceptional behaviour; do not silently switch |
| Paused role (viewed in management) | Role lifecycle paused | Paused status, no active assignment | Reactivate (explicit) | Cannot be global active role while paused |
| Archived role (viewed in management) | Role archived | Archived status, read-only history | Restore/reactivate | Cannot be evaluated |
| Draft role | Role exists in Draft lifecycle | Draft config checklist | Activate role (Draft → Active) | Not assignable as active until lifecycle is Active |

**Rule (confirmed):** A role may be set as the global active role only when its lifecycle is `Active`. Publishing a configuration is a separate readiness concern: a role without a published version cannot be used for evaluations, and the workspace must state that explicitly. Draft roles may be edited and explicitly activated (Draft → Active); activation of the lifecycle does not change the global assignment.

### 3.3 Configuration states

| State | Meaning | User sees | Primary action |
|---|---|---|---|
| No published configuration | Role has never been published | Setup checklist, missing publish | Complete and publish |
| Draft/proposed changes | Edits not yet published | "Unpublished changes" banner | Publish new version / discard draft |
| Published current version | Latest published config is active for role | Version number + published timestamp | Edit (creates new draft) |
| New configuration version published | New immutable version created | "Version vN published" confirmation | Return to workspace |
| Version comparison | User comparing versions | Side-by-side diff/summary [Proposal] | Understand changes |

### 3.4 Evaluation states

| State | Meaning | User sees | Primary action |
|---|---|---|---|
| No evaluations | Role has no records | Empty state with explanation | Use extension to evaluate / check setup |
| Evaluation requested/processing | Evaluation in progress (if async shown) | Processing indicator | Wait / return later |
| Evaluation completed | Result available | Score/verdict/confidence summary | Open detail |
| Evaluation failed | Processing/provider/validation failure | Honest failure state, no fabricated score | Retry from extension/source context |
| Insufficient evidence | Not enough evidence to judge | Explicit "Insufficient evidence" verdict | Review gaps / gather more evidence |
| Cancelled [Future] | Cancelled before completion | Cancelled record | None |

### 3.5 Data/permission states

| State | Trigger | User sees | Primary action |
|---|---|---|---|
| Empty history | No evaluations for filter | "No evaluations match this view" | Clear filters / change version |
| Empty intelligence | Not enough data or suppressed cohort | "Not enough data to show aggregates" | Wait for more evaluations |
| Retention expired/removed | Record deleted by retention | Not shown; counts reflect available data | N/A |
| Permission denied | Role action not allowed | Disabled action + reason | Request access [Proposal] |

---

## 4. User actions

### 4.1 Core action model

| Workflow | User intention | Entry point | System response | Resulting state | Error/recovery |
|---|---|---|---|---|---|
| Sign in | Access Paperclip | Login page | IdP auth, load user context | Active role or no-active-role | Auth failure: retry; expired: re-auth |
| Create role | Start a new hiring role | No-active-role / Roles area | Create Draft role, open config | Draft role config | Validation error inline; save draft |
| Configure role | Define requirements | Role config | Save draft/proposed config | Draft/proposed changes | Field validation; no data loss on nav |
| Publish configuration | Make config usable | Config screen | Validate, create immutable version | Published version | Missing required fields: block with checklist |
| Activate role (lifecycle) | Move Draft to Active | Role management | Confirm Draft → Active transition; assignment unchanged | Active lifecycle role | Failure: no state change |
| Set active role | Set global working role | Role list/detail/config | Confirm, set backend assignment | Active Role Workspace | Role not Active: explain why |
| Switch active role | Change working context | Global role switcher | Confirm switch, update assignment | New active workspace | Failure: keep previous active role |
| Review workspace | Understand role state | Default landing | Load role, config, eval summary | Informed user | Partial load: show available sections + section errors |
| View evaluation history | Inspect outcomes | Workspace/history | Load version-aware list | History list | Empty/filter empty states |
| Open evaluation detail | Understand one result | History/recent list | Load immutable record | Detail view | Not found/removed: explicit message |
| Edit active role config | Update criteria | Workspace/config | Open draft from latest published | Draft/proposed changes | Conflict: reload latest version |
| Pause role | Temporarily stop use | Role management | Confirm; pause role; clear assignment if active | No active role | Failure: no state change |
| Archive role | Retire role | Role management | Confirm; archive; clear assignment if active | No active role | Failure: no state change |
| Restore/reactivate | Bring role back | Role management | Confirm; restore defaults to Draft, explicit activation is a separate step | Draft by default, or Active when explicitly chosen | Publishing is separately required before evaluations |
| Manage account/privacy | Review controls | Settings | Show account/privacy/retention info | Settings view | Save errors inline |

### 4.2 Destructive/critical action rules

| Action | Confirmation required | What user must understand |
|---|---|---|
| Activate role (lifecycle) | Yes | Draft becomes Active; the global active role does not change. |
| Set active role | Yes (lightweight) | This becomes the global active role across website and extension; role must have Active lifecycle. |
| Switch role | Yes | Switches global active role; extension will use the new role. |
| Publish new version | Yes | Creates immutable version; future evaluations use it; past evaluations remain unchanged. |
| Pause role | Yes | Role cannot be used for evaluations; active assignment will be cleared. |
| Archive role | Yes | Role removed from active use; history remains; active assignment cleared. |
| Restore role | Yes | Restores role for management; activation is separate. |
| Discard draft changes | Yes | Unsaved/unpublished config changes lost. |

---

## 5. Information hierarchy rules

1. **Current context first:** active role name, status, version, and whether it's ready.
2. **Meaning before metrics:** verdict/reason summary before counts.
3. **Actionable next:** one primary next action per state.
4. **Detail on demand:** full evidence, raw-ish extracted summaries, and version metadata in detail views.
5. **No dead-end screens:** every empty/error state gives a next step.

## 6. Terminology (shared website + extension)

| Term | Usage | Avoid |
|---|---|---|
| Active role | The one globally selected role | "current job", "selected JD" (legacy extension term) |
| Configuration version | Immutable published config snapshot | "version" alone without context |
| Evaluation | One candidate assessment against a role version | "scan" as primary term |
| Profile audit | Deeper profile assessment | "deep audit" as product term (legacy UI) |
| Verdict | Structured outcome | "AI decision" |
| Confidence | Evidence/confidence assessment | "accuracy" |
| Insufficient evidence | Explicit verdict/state | "unknown candidate" |
| Recruiter decision | Human next step | "AI recommendation to hire" |

## 7. Accessibility and responsiveness (baseline decisions)

- Desktop-first, fully responsive down to tablet/mobile widths.
- Keyboard navigable: all actions, filters, dialogs, tabs.
- Visible focus states using existing focus token (`--c-focus`).
- Semantic landmarks: header, nav, main, aside where used.
- Tables/lists have row actions accessible by keyboard.
- Color never sole carrier of meaning (labels/icons/text accompany status colors).
- Minimum contrast aligned to WCAG AA (existing token note for Sage adjustment is respected).
- Respect `prefers-reduced-motion`.

## 8. Risks / uncertainties

- **Auth provider UX** is not selected (D2) — design uses generic sign-in/expired-session states.
- **Async evaluation** may be needed (A6) — state model includes processing but MVP may return sync Completed/Failed.
- **Aggregate suppression threshold** (D10, proposed ≥10) — intelligence UI must handle "insufficient data/suppressed" state; prototype uses 10 as the proposed value.
- **Role lifecycle restore target** is confirmed: restore defaults to Draft, and explicit activation to Active is a separate action.

## 9. Stage 1 outcome

- Complete: end-to-end journey, state model, action model, terminology, experience principles.
- Next: `02_INFORMATION_ARCHITECTURE.md` will define navigation, page hierarchy, global/role-specific elements, and routing.
