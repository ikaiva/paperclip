# 06 — Wireframe Specification

**Status:** Stage 6 — low-fidelity structural spec  
**Style:** monochrome, neutral, structure-first. No final visual polish.

## 1. Global shell (all authenticated pages)

```text
+----------------------------------------------------------------------------------+
| [logo] Paperclip      Active role: Senior Backend Engineer v  [Active v3]  [U]  |
+-------------------+--------------------------------------------------------------+
| Workspace         | Breadcrumb/context bar                          [Primary CTA]  |
| Evaluations       | Subtitle / version/context                                    |
| Intelligence      |--------------------------------------------------------------|
| Configuration     |                                                              |
|                   |  Content area                                                |
| ----------------  |                                                              |
| Roles             |                                                              |
| Settings          |                                                              |
+-------------------+--------------------------------------------------------------+
```

- Left nav persistent on desktop.
- Role switcher is a top-bar control opening a dialog.
- Context bar always shows where user is and what role/version scope applies.

## 2. Active Role Workspace (`/`)

Priority order:
1. Context bar (role, status, version, primary action)
2. Alert banner (conditional)
3. Evaluation summary strip/cards
4. Recent evaluations
5. Intelligence highlights
6. Role snapshot / next actions

```text
Context: Senior Backend Engineer [Active] [Config v3 Published 2026-05-10]
Actions: [View evaluations] [Role actions v]

[Banner: No evaluations yet / Unpublished changes / etc.]

[Evaluations v3] [Strong+Match] [Partial Match] [Not rec./Insuff.] [Failed]
     24              9               11               3           1

Recent evaluations                                      Role snapshot
+--------------------------------------------------+   +----------------------+
| Time      Verdict         Score Conf  Ver  >     |   | Mandatory: 5         |
| 10:24     Strong match    82    High  v3   View  |   | Preferred: 4         |
| ...                                              |   | Notice: <= 30 days   |
+--------------------------------------------------+   | Strictness: Standard |
[View all evaluations]                                  | [Edit configuration] |
                                                        +----------------------+
Needs attention
- SQL evidence missing in 7 evaluations (v3)
- Notice period unknown in 4 evaluations (v3)
[Open intelligence]
```

## 3. No Active Role state (`/`)

```text
+---------------------------------------------------------------+
| No active role selected                                        |
| Paperclip evaluates candidates against the active role.        |
| Create a role or set an existing role as active.               |
|                                                                |
| [Create role]   [Choose existing role]                         |
|                                                                |
| Existing roles (if any)                                        |
| - Senior Backend Engineer   Draft     [Open] [Activate role]   |
| - Frontend Engineer         Paused    [Open]                  |
+---------------------------------------------------------------+
```

## 4. Roles list (`/roles`)

```text
Roles                                           [Create role]
[All] [Draft] [Active] [Paused] [Archived]

+-------------------------------------------------------------------+
| Role                    Status   Version  Updated     Active  ... |
| Senior Backend Engineer Active   v3       2026-05-13  Yes     ...  |
| Frontend Engineer       Paused   v1       2026-05-01  No      ...  |
+-------------------------------------------------------------------+
Row actions: Open, Set as active (Active lifecycle), Activate (Draft → Active), Pause, Archive, Restore
```

## 5. Role creation (`/roles/new`)

Single-column form:
- Role identity (title, location, employment type optional)
- Job description
- Mandatory requirements (list input)
- Preferred requirements (list input)
- Experience / notice period
- Evaluation settings (strictness, knockout toggles [proposal defaults])
- Footer: [Cancel] [Create draft role]

## 6. Configuration (`/roles/:roleId/configuration`)

```text
Senior Backend Engineer — Configuration          [Publish version]
Current published: v3 (2026-05-10)   Draft changes: Yes

[Identity]
[Job description]
[Mandatory requirements]
[Preferred requirements]
[Experience & notice period]
[Evaluation settings]

Version history
v3  Published 2026-05-10  by ...  [View] [Compare]
v2  Published 2026-04-22  ...
v1  Published 2026-04-10  ...

Compare versions: [v2] vs [v3]  [Compare]
Diff panel shows changed fields/requirements. [Proposal for field-level diff UI; version list/history is confirmed]
```

## 7. Evaluations list (`/roles/:roleId/evaluations`)

```text
Evaluations — Senior Backend Engineer (Active role)
Filters: [Version v3 v] [Verdict v] [Status v] [Date range]

+-------------------------------------------------------------------+
| ID     Time       Verdict          Score Confidence Version Status |
| 2026-05-13 10:24 Strong match     82    High       v3      Done   |
| 2026-05-13 09:58 Partial match    61    Medium     v3      Done   |
| 2026-05-13 09:10 Insufficient     —     Low        v3      Done   |
+-------------------------------------------------------------------+
```

## 8. Evaluation detail (`/roles/:roleId/evaluations/:evaluationId`)

```text
< Back to evaluations
Evaluation EV-2026-00124
Evaluated against Config v3 (2026-05-10) — immutable

[Summary card: Verdict | Score | Confidence | Knockout]
[Explanation]

Mandatory requirements
+-------------------------------------------------------------+
| Requirement            Result            Evidence  Impact   |
| C#/.NET backend        Met               Supported High    |
| SQL production use     Missing evidence  Missing   High    |
+-------------------------------------------------------------+

Preferred requirements
Experience / notice period
Strengths / Gaps
Reasoning
Metadata
```

## 9. Intelligence (`/roles/:roleId/intelligence`)

```text
Intelligence — Senior Backend Engineer
Version scope: [v3 (current)]  Compare: [off]

[Verdict distribution] [Common mandatory failures] [Common gaps]
[Confidence pattern]   [Score distribution]

Each block: label, value/list, "Based on N evaluations (v3)".
Suppressed state: "Not enough data to display this breakdown."
```

## 10. Settings

Left/settings subnav: Account, Privacy.
Account: user, org, sign out.
Privacy: stored/not stored, retention (provisional), controls.

## 11. Responsive rules

- < 1100px: side panel below main.
- < 900px: nav collapses to top menu.
- < 700px: tables become cards; filters stack.

## 12. Accessibility/wireframe notes

- Keyboard focus visible.
- Dialogs trap focus.
- No icon-only critical actions.
- Status always has text.
