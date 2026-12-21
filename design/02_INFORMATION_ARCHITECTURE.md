# 02 — Information Architecture

**Status:** Stage 2 (Information Architecture) — draft for review  
**Depends on:** `design/01_EXPERIENCE_ARCHITECTURE.md`  
**Scope:** Paperclip website IA. Extension inherits the same concepts/terms/states.

---

## 1. IA decisions

| Decision | Choice | Reason |
|---|---|---|
| Default landing | Active Role Workspace (`/`) | Confirmed: web opens directly into globally active role. |
| No-active-role handling | Dedicated setup state at `/` (not a dead-end redirect loop) | Clear intentional path; no silent activation. |
| Role as primary object | All evaluation/history/intelligence/config views are scoped to a role; active role is default scope | Matches product model. |
| Navigation model | Persistent app shell with active-role context + primary nav + secondary nav | Fast orientation; minimal depth. |
| Role switching | Global role switcher in shell; explicit confirmation | Active role is global across web+extension. |
| Separate "Role Management" page | Yes (`/roles`) for create/select/set active/activate lifecycle/pause/archive/restore | Needed, but not default landing. |
| Config + versions combined | Yes (`/roles/:roleId/configuration`) with version history/comparison section | Configuration and version history are one mental model. |
| Evaluation detail as sub-route | Yes (`/roles/:roleId/evaluations/:evaluationId`) | Shareable/deep-linkable; preserves history context. |
| Settings separate | Yes (`/settings/*`) | Account/privacy controls are distinct from role work. |

---

## 2. Site map

```mermaid
flowchart TB
    Root["/ (entry)"] --> Auth{Authenticated?}
    Auth -- No --> SignIn["/sign-in"]
    Auth -- Yes --> HasRole{Active role?}
    HasRole -- Yes --> Workspace["/ (Active Role Workspace)"]
    HasRole -- No --> NoRole["/ (No active role setup state)"]

    Workspace --> Evaluations["/roles/:roleId/evaluations"]
    Evaluations --> EvalDetail["/roles/:roleId/evaluations/:evaluationId"]
    Workspace --> Intelligence["/roles/:roleId/intelligence"]
    Workspace --> Configuration["/roles/:roleId/configuration"]
    Configuration --> Versions["Versions & comparison (section)"]
    Workspace --> Roles["/roles (manage roles)"]
    Roles --> NewRole["/roles/new"]
    NewRole --> Configuration
    Roles --> RoleDetail["/roles/:roleId (role summary/manage)"]
    Workspace --> Settings["/settings"]
    Settings --> Account["/settings/account"]
    Settings --> Privacy["/settings/privacy"]
```

## 3. Route map

| Route | Purpose | Access | Primary content |
|---|---|---|---|
| `/sign-in` | Authentication | Unauthenticated | Sign in, session expired and auth-unavailable messages |
| `/` | Active Role Workspace or No Active Role state | Authenticated | Workspace for active role; or setup/set-active CTA |
| `/roles` | Role management | Authenticated | All roles, status, active indicator, create/set-active/activate-lifecycle/pause/archive/restore |
| `/roles/new` | Role creation | Authenticated | Create Draft role (identity + initial config) |
| `/roles/:roleId` | Role summary/management | Authenticated | Role status, latest config, actions; deep link for non-active roles |
| `/roles/:roleId/configuration` | Role configuration & versions | Authenticated | Edit draft/proposed config, publish, version history, compare versions |
| `/roles/:roleId/evaluations` | Evaluation history | Authenticated | Version-aware list/filter/search by metadata |
| `/roles/:roleId/evaluations/:evaluationId` | Evaluation detail | Authenticated | Immutable explainable result |
| `/roles/:roleId/intelligence` | Role intelligence | Authenticated | Version-aware aggregates/patterns |
| `/settings/account` | Account/org settings | Authenticated | Profile, org context, sign out |
| `/settings/privacy` | Privacy/data controls | Authenticated | Retention policy, data handling, export/delete controls [Proposal where needed] |

**Routing rule:** When user opens `/` with an active role, render workspace for that role. Primary nav links resolve to the active role's scoped routes. Role management can open non-active roles by explicit route.

## 4. Primary navigation

### 4.1 Global shell

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Paperclip logo   Active role: [Senior Backend Engineer ▾]   [Settings] [User]│
├───────────────┬──────────────────────────────────────────────────────────────┤
│ WORKSPACE     │ Page title / context bar                                     │
│ EVALUATIONS   │                                                              │
│ INTELLIGENCE  │ Main content                                                 │
│ CONFIGURATION │                                                              │
│               │                                                              │
│ ROLES         │                                                              │
│ SETTINGS      │                                                              │
└───────────────┴──────────────────────────────────────────────────────────────┘
```

### 4.2 Primary nav (active-role scoped)

Visible when an active role exists:

| Label | Route | Why this label |
|---|---|---|
| Workspace | `/` | Plain-language home for the active role's current state. |
| Evaluations | `/roles/:activeRoleId/evaluations` | Matches the core product object. |
| Intelligence | `/roles/:activeRoleId/intelligence` | Signals role-level patterns, not generic analytics dashboard. |
| Configuration | `/roles/:activeRoleId/configuration` | Directly maps to role setup/requirements/versioning. |

### 4.3 Secondary nav

| Label | Route | Purpose |
|---|---|---|
| Roles | `/roles` | Manage all roles, create/select/set active/lifecycle. |
| Settings | `/settings/account` (default) | Account and privacy/data controls. |

### 4.4 Global elements

- **Role switcher:** shows active role name, lifecycle/status chip, config version. Action opens role list/switch dialog.
- **Context bar:** page title, role context, version context where relevant, primary action.
- **Status indicators:** auth state, network/save state, unsaved draft changes.
- **Global search:** **[Future/Proposal]** not in v1 IA; would add complexity and requires backend support.
- **Help/docs:** **[Proposal]** lightweight link in footer/settings.

## 5. Page hierarchy

| Level | Pages | Notes |
|---|---|---|
| L0 Entry | Sign-in | Outside app shell |
| L1 Default workspace | Active Role Workspace / No active role | First authenticated destination |
| L1 Role management | Roles | Cross-role management |
| L1 Settings | Account/Privacy | User/org controls |
| L2 Role-scoped | Configuration, Evaluations, Intelligence, Role summary | Scoped by role ID; active role default |
| L3 Detail | Evaluation detail, Version comparison (can be panel/section) | Deep detail |

## 6. No-active-role state (critical)

When there is no active role, `/` shows:

- Clear message: "No active role selected."
- Explanation: "Paperclip evaluates candidates against the active role. Create a role or set an existing role as active."
- Primary action: **Create role**.
- Secondary action: **Choose existing role** (if roles exist).
- No silent selection.
- No evaluations/intelligence/config nav for active role; show Roles and Settings.
- If the shared assignment changed in another environment, show an explicit "refresh shared context" prompt; never switch silently.

## 7. Role management model

`/roles` is the management surface:

- Table/list of roles with: title, lifecycle status, latest published version, last updated, active indicator.
- Actions per role: Open, Set as active (Active lifecycle), Activate (Draft → Active lifecycle), Pause, Archive, Restore (default Draft, or Active when explicitly chosen).
- Create role CTA.
- Filters: All / Draft / Active / Paused / Archived.
- Lifecycle activation and active-role assignment are separate, explicit, and confirmed.

`/roles/new`:
- Minimal creation form: role title, job description, location/employment type (optional), initial mandatory/preferred requirements, strictness defaults.
- Saves as Draft role + draft config.
- Post-create: go to Configuration page with a clear path: publish a configuration, activate the role lifecycle (Draft → Active), then set it as the active role.
- **Do not auto-activate the lifecycle or auto-assign the global active role.**

## 8. Configuration + versioning IA

`/roles/:roleId/configuration` combines:

- **Configuration editor:** identity, job description, requirements, evaluation settings.
- **Publication state:** draft changes / published version.
- **Version history:** list of immutable versions with timestamp, author, rubric/engine metadata.
- **Version comparison:** select two versions and view differences (labelled "Comparison — versions are not recalculated"). [Proposal for side-by-side diff UI; list/history is confirmed need]

This avoids a separate "version history page" while satisfying the requirement.

## 9. Evaluation IA

`/roles/:roleId/evaluations`:
- List/table with evaluation ID (non-identifying reference), time, verdict, score, confidence, config version, status.
- Filters: version, verdict, confidence, status/date range.
- No candidate identity columns.
- Row opens detail.

`/roles/:roleId/evaluations/:evaluationId`:
- Full explainable result.
- Pinned version banner: "Evaluated against Configuration vN (published date)".
- Sections: summary, mandatory requirements, preferred requirements, experience, evidence/skills, gaps, knockout reasons, reasoning, metadata.

## 10. Intelligence IA

`/roles/:roleId/intelligence`:
- Role-level aggregates scoped to selected config version by default.
- Explicit version selector and comparison mode label.
- Cards/sections only for data supported by backend: verdict distribution, score distribution, common mandatory failures, common evidence gaps, confidence patterns. [Some aggregate types are proposals until backend contract confirms]
- Suppressed/insufficient-data state.

## 11. Settings IA

- `/settings/account`: signed-in user, org, session/sign-out.
- `/settings/privacy`: privacy principles, retention period (provisional), what is stored/not stored, data controls (deletion requests/exports as proposals pending backend/legal).

## 12. Cross-environment consistency (website ↔ extension)

| Concept | Website | Extension (confirmed environment; UX design later) |
|---|---|---|
| Active role | Global role switcher/workspace | Same active role shown/read-only context |
| Config version | Version number + publish date | Evaluations reference same version |
| Evaluation result | Full detail page | Compact in-context card; "Open in Paperclip" deep link |
| States | Shared vocabulary | Same empty/error/auth/no-active-role states |
| Actions | Full management | Contextual evaluation only; no config editing |

## 13. Responsive layout rules

- Desktop: left nav + content.
- Tablet: collapsible nav rail.
- Mobile: top bar + bottom/overlay nav; content stacked; tables become cards/lists.
- Evaluation detail and config use single-column stacked sections on small screens.

## 14. Stage 2 outcome

- Complete: site map, routes, primary/secondary nav, page hierarchy, no-active-role handling, role-scoped IA, config/version combination, cross-environment mapping.
- Next: `03_PAGE_SPECIFICATIONS.md` will define each essential page's purpose, hierarchy, components, actions, and states.
