# 03 — Page Specifications

**Status:** Stage 3 — draft for review  
**Depends on:** `01_EXPERIENCE_ARCHITECTURE.md`, `02_INFORMATION_ARCHITECTURE.md`

Each page spec defines purpose, intent, hierarchy, actions, components, states, responsive/accessibility notes. Only confirmed product capabilities are presented as committed; proposals are labeled.

---

## 1. Sign-in / Authentication

- **Route:** `/sign-in`
- **Purpose:** Secure access to Paperclip.
- **User intent:** "Let me get into my workspace."
- **Information displayed:** Paperclip brand, short value statement, sign-in action, session-expired and auth-unavailable messages when relevant, error message.
- **Hierarchy:** Brand -> message -> primary sign-in button -> support text.
- **Primary action:** Sign in (managed IdP).
- **Secondary actions:** Contact support [Proposal].
- **Components:** Auth card, brand mark/wordmark, primary button, alert.
- **Navigation:** On success -> intended route or `/`.
- **Loading:** Button/loading state during redirect.
- **Empty:** N/A.
- **Error:** Auth failed, access denied, session expired, identity provider unavailable.
- **Responsive:** Centered card; full-width on mobile.
- **Accessibility:** Focus lands on heading; button labeled; errors announced.

## 2. Active Role Workspace (default)

- **Route:** `/`
- **Purpose:** Immediate understanding of active role state and what to do next.
- **User intent:** "What is happening with this role, and what should I understand or do next?"
- **Information displayed:** Active role identity/status; latest config version; configuration readiness; evaluation summary (count, recent verdicts, confidence pattern); recent evaluations list; role intelligence highlights; key gaps/failures; next actions.
- **Hierarchy:** Context bar (role + version + status) -> readiness/alerts -> evaluation outcome summary -> recent evaluations -> intelligence highlights -> role setup snapshot.
- **Primary action:** Open latest evaluation / view evaluations (contextual).
- **Secondary actions:** Edit configuration, view all evaluations, view intelligence, switch role, pause/archive (in role actions menu).
- **Components:** Page header, role status chips, metric summary cards (text-first), recent evaluations table, insight list, config summary panel, empty-state panel.
- **Navigation:** To evaluations, evaluation detail, intelligence, configuration, roles.
- **Loading:** Skeleton for header/cards/table.
- **Empty (no evaluations):** "No evaluations yet" + explanation + "Open extension setup" [Proposal] / "Review role configuration".
- **No active role state:** Replaces workspace content (see Page 3).
- **Role switched elsewhere:** Refresh prompt with current context; refresh shared context on action, never switch silently.
- **Error:** Section-level errors; workspace shell remains.
- **Responsive:** Two-column desktop (main + side panel), stacked on tablet/mobile.
- **Accessibility:** Landmarks, table semantics, status text not color-only.

## 3. No Active Role Setup State

- **Route:** `/` (when no assignment)
- **Purpose:** Clear path to create a role or set an existing role as active.
- **User intent:** "I need to set up or choose a role."
- **Information displayed:** Message, explanation of active role, existing roles (if any), create CTA.
- **Hierarchy:** Message -> explanation -> choose existing role list (optional) -> create role CTA.
- **Primary action:** Create role.
- **Secondary actions:** Set existing role as active.
- **Components:** Empty-state hero, role picker list, CTA buttons.
- **Navigation:** `/roles/new`, role assignment flow.
- **Loading:** Role list skeleton.
- **Empty (no roles at all):** First-time setup variant.
- **Error:** Unable to load roles.
- **Responsive:** Centered content column.
- **Accessibility:** Clear heading and actionable buttons.

## 4. Role Management

- **Route:** `/roles`
- **Purpose:** Manage all roles and lifecycle.
- **User intent:** "I need to create, find, switch, or manage roles."
- **Information displayed:** Roles list with title, lifecycle, latest version, updated time, active indicator.
- **Hierarchy:** Header + create action -> filters -> role list/table.
- **Primary action:** Create role.
- **Secondary actions:** Open, Set as active (Active lifecycle), Activate (Draft → Active lifecycle), Pause, Archive, Restore.
- **Components:** Page header, filter tabs, role table/list, status chips, action menu, confirmation dialogs.
- **Navigation:** To role detail/config/new.
- **Loading:** Table skeleton.
- **Empty:** No roles yet -> create first role.
- **Error:** List load failure.
- **Responsive:** Table on desktop, cards on mobile.
- **Accessibility:** Row actions keyboard accessible; confirmation dialogs focus-trapped.

## 5. Role Creation

- **Route:** `/roles/new`
- **Purpose:** Create a new Draft role.
- **User intent:** "Define a new role."
- **Information displayed:** Role identity fields, job description, requirements, evaluation settings defaults.
- **Hierarchy:** Header -> identity -> requirements -> evaluation settings -> save/create.
- **Primary action:** Create draft role.
- **Secondary actions:** Cancel.
- **Components:** Form sections, text inputs, text area, chip/list inputs for skills, numeric/selector controls, inline validation.
- **Navigation:** On create -> `/roles/:roleId/configuration` (draft). No lifecycle activation or active-role assignment.
- **Loading:** Save state.
- **Empty:** Prefilled sensible defaults (provisional) where safe.
- **Error:** Validation errors; save failure.
- **Responsive:** Single-column form.
- **Accessibility:** Labels, required markers, error associations.

## 6. Role Summary / Management Detail

- **Route:** `/roles/:roleId`
- **Purpose:** Manage a specific role's lifecycle and entry points.
- **User intent:** "What's the status of this role and what can I do?"
- **Information displayed:** Role identity, lifecycle, active assignment, latest published version, evaluation count, last evaluation, actions.
- **Hierarchy:** Header/status -> key facts -> actions -> links to config/history/intelligence.
- **Primary action:** Set as active (Active lifecycle) or Activate role (Draft → Active lifecycle), or Open configuration.
- **Secondary actions:** Pause, Archive, Restore, Open evaluations/intelligence.
- **Components:** Summary panel, status chips, action buttons/menu, confirmation dialogs.
- **Navigation:** To config/history/intelligence/roles.
- **Loading:** Skeleton.
- **Empty:** No published version / no evaluations.
- **Error:** Not found/access denied.
- **Responsive:** Stacked panels.
- **Accessibility:** Status and actions labeled.

## 7. Role Configuration & Versions

- **Route:** `/roles/:roleId/configuration`
- **Purpose:** Configure role and manage immutable versions.
- **User intent:** "Set or update what Paperclip evaluates against."
- **Information displayed:** Current published version, draft/proposed changes, form sections, version history, compare versions.
- **Hierarchy:** Context bar (role + current version) -> draft/published status banner -> config form -> publish action -> version history/comparison.
- **Primary action:** Publish configuration version.
- **Secondary actions:** Save draft [Proposal], discard changes, compare versions, activate role (lifecycle), set as active.
- **Components:** Sectioned form, version badge, diff/compare panel, version list table, confirmation modal.
- **Navigation:** Back to workspace/role summary.
- **Loading:** Form skeleton.
- **Empty:** No published version yet.
- **Error:** Validation, publish conflict, stale version; detect conflict and prevent silent overwrite (reload-latest action).
- **Responsive:** Form single column; version compare stacked.
- **Accessibility:** Section headings, form grouping, keyboard-accessible compare controls.

## 8. Evaluation History

- **Route:** `/roles/:roleId/evaluations`
- **Purpose:** Browse evaluation results for a role.
- **User intent:** "What evaluations happened and what were the outcomes?"
- **Information displayed:** Evaluation ID/short ref, timestamp, verdict, score, confidence, config version, status.
- **Hierarchy:** Header + filters -> results table/list -> pagination.
- **Primary action:** Open evaluation detail.
- **Secondary actions:** Filter by version/verdict/status, clear filters.
- **Components:** Filter bar, table/list, status/verdict chips, pagination, empty state.
- **Navigation:** To evaluation detail.
- **Loading:** Table skeleton.
- **Empty:** No evaluations; or no filter matches.
- **Error:** Load failure.
- **Responsive:** Cards on mobile with key fields.
- **Accessibility:** Table headers, filter labels, row links.

## 9. Evaluation Detail

- **Route:** `/roles/:roleId/evaluations/:evaluationId`
- **Purpose:** Explain one evaluation result.
- **User intent:** "Why did Paperclip reach this result?"
- **Information displayed:** Summary (verdict, score, confidence), role/config version, timestamp, mandatory/preferred results, experience/skills evidence, notice period (if applicable), strengths, gaps, knockout reasons, reasoning, metadata.
- **Hierarchy:** Context banner (immutable, version pinned) -> summary -> mandatory/knockouts -> evidence/requirements -> strengths/gaps -> reasoning -> metadata.
- **Primary action:** Return to history / use insight for recruiter decision.
- **Secondary actions:** Open role config version, copy summary [Proposal].
- **Components:** Summary header, verdict/confidence badges, requirement result list, evidence table, callouts, metadata panel.
- **Navigation:** Back to history/workspace; link to config version.
- **Loading:** Skeleton sections.
- **Empty:** Missing sections handled as "Not assessed / not available".
- **Error:** Not found/removed by retention.
- **Responsive:** Stacked sections.
- **Accessibility:** Structured headings, lists, readable tables.

## 10. Role Intelligence

- **Route:** `/roles/:roleId/intelligence`
- **Purpose:** Show version-aware patterns across evaluations.
- **User intent:** "What patterns are emerging for this role?"
- **Information displayed:** Version selector, verdict/score distribution, common mandatory failures, evidence gaps, confidence patterns.
- **Hierarchy:** Context + version selector -> key patterns -> distributions -> detailed breakdowns.
- **Primary action:** Change version scope / open evaluations.
- **Secondary actions:** Compare versions (confirmed need, explicitly labelled; comparison UI pattern [Proposal]).
- **Components:** Version selector, stat cards, bar/distribution charts (simple), insight lists, suppressed-data state.
- **Navigation:** To evaluations filtered by version.
- **Loading:** Skeleton cards.
- **Empty:** No evaluations.
- **Insufficient data:** Suppressed aggregates message.
- **Error:** Load failure.
- **Responsive:** Cards stack.
- **Accessibility:** Charts have text summaries/tables.

## 11. Account & Privacy Settings

- **Route:** `/settings/account`, `/settings/privacy`
- **Purpose:** Manage account and understand data controls.
- **User intent:** "Who am I signed in as, and how is data handled?"
- **Information displayed:** User/org info, sign out, privacy principles, stored/not stored data, retention period (provisional), controls.
- **Hierarchy:** Settings nav -> section content.
- **Primary action:** Sign out / manage setting.
- **Secondary actions:** Request deletion/export [Proposal pending backend/legal].
- **Components:** Settings side nav, info panels, definition lists, action buttons.
- **Navigation:** Back to workspace.
- **Loading:** Skeleton.
- **Empty:** N/A.
- **Error:** Save/load failure.
- **Responsive:** Stacked.
- **Accessibility:** Clear form/control labels.

## 12. Cross-cutting components

| Component | Used in | Notes |
|---|---|---|
| App shell | All authenticated pages | Role switcher, nav, user menu |
| Role switcher dialog | Shell | Lists eligible active roles; confirms switch |
| Status chip | Roles/evals/config | Consistent color+label |
| Verdict badge | Workspace/history/detail/intelligence | Strong Match / Match / Partial Match / Not Recommended / Insufficient Evidence |
| Confidence indicator | Detail/history | High/Medium/Low/Unknown [Proposal for scale] |
| Version badge | Everywhere version matters | `vN` + published date |
| Confirmation dialog | Set active/activate lifecycle/pause/archive/restore/publish/discard | Explicit consequence text |
| Empty state block | All lists | Message + reason + next action |
| Error block | All pages | Safe message + retry |
| Evidence row | Detail | Requirement, evidence state, notes |
