# 04 — Active Role Workspace

**Status:** Stage 4 — primary design destination (detailed spec)  
**Route:** `/` when a globally active role exists

## 1. Purpose

The Active Role Workspace is the recruiter's home base. It answers one question immediately:

> "What is happening with this role, and what should I understand or do next?"

It is not a generic analytics dashboard. It is a role-state and evaluation-understanding surface.

## 2. User intent

- Confirm which role is active.
- Verify the role is configured and usable.
- See recent evaluation outcomes and what they mean.
- Spot patterns (gaps, knockout failures, confidence issues) without being misled.
- Take the next useful action.

## 3. Layout (desktop wireframe)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Context bar                                                                  │
│ Active role: Senior Backend Engineer   [Active]  [Config v3 • Published]     │
│ Primary action: View evaluations        Secondary: Edit configuration ▾      │
├──────────────────────────────────────────────────────────────────────────────┤
│ [Readiness/alert banner if needed: "Unpublished changes" / "No evaluations"] │
├─────────────────────────────── MAIN (2/3) ────────────────┬── SIDE (1/3) ──┤
│ Evaluation summary                                        │ Role snapshot   │
│ ┌────────────┬────────────┬────────────┬──────────────┐   │ Title           │
│ │Evaluations │Strong/Match│Partial Match│Not rec./Insuff│   │ Location/type   │
│ │ 24         │ 9          │ 11         │ 4            │   │ Mandatory reqs  │
│ └────────────┴────────────┴────────────┴──────────────┘   │ Notice period   │
│                                                           │ Config version  │
│ Recent evaluations                                        │ [Edit config]   │
│ ┌───────────────────────────────────────────────────────┐ │ [Switch role]   │
│ │ 10:24  Strong match   82  High confidence   v3  View │ │                 │
│ │ 09:58  Partial match  61  Medium           v3  View  │ │ Needs attention │
│ │ 09:10  Insufficient   --  Low              v3  View  │ │ • Missing notice│
│ └───────────────────────────────────────────────────────┘ │   period in 4   │
│ [View all evaluations]                                    │ • Mandatory: SQL│
│                                                           │   failed in 7   │
│ Role intelligence highlights                              │ [View intel]    │
│ - Most common mandatory failure: PostgreSQL evidence      │                 │
│ - Most common gap: production ownership evidence          │                 │
│ - Confidence is low in 25% of evaluations (v3)            │                 │
│ [Open intelligence]                                       │                 │
└───────────────────────────────────────────────────────────┴─────────────────┘
```

## 4. Information hierarchy

1. **Context (always visible):** role name, lifecycle, active status, current config version.
2. **Readiness:** is the role usable? unpublished changes? no config? paused/archived should not appear here because active assignment would be cleared.
3. **Outcome summary:** what evaluations are saying (counts by verdict category, not vanity metrics).
4. **Recent evidence:** latest evaluations with enough info to decide where to look.
5. **Patterns needing attention:** only supported, version-aware highlights.
6. **Configuration snapshot:** what the role is currently asking for.

## 5. Content blocks

### 5.1 Context bar
- Role title (primary).
- Chips: `Active` (lifecycle/assignment), `Config vN`, `Published <date>`.
- Optional warning chip: `Unpublished changes`.
- Actions: `View evaluations` (primary), overflow menu: Edit configuration, Switch role, Pause role, Archive role.

### 5.2 Readiness/alert banner (conditional)
| Condition | Message | Action |
|---|---|---|
| No published config | "This role has no published configuration. Publish a configuration before using it for evaluations." | Go to configuration |
| Unpublished changes | "You have unpublished configuration changes. Evaluations use the latest published version (vN)." | Review changes / Publish |
| No evaluations | "No evaluations yet. Run evaluations from the Paperclip extension while this role is active." | Extension help [Proposal] / Review config |
| Provider/system issue [runtime] | "Recent evaluations could not be completed." | View failures |

### 5.3 Evaluation summary (text-first)
- Total evaluations (for selected default scope = latest published version) with label "Evaluations (vN)".
- Verdict breakdown: Strong match, Match, Partial match, Not recommended, Insufficient evidence.
- Confidence pattern: simple count/percent of low/unknown confidence [Proposal if available].
- No unique-candidate counts. No "time saved" claims unless measured.

**Revision (2026-12-19, owner-approved): facts-only review panel.** The summary is presented as data, not commentary:

- Two exact figures: evaluations recorded (vN), and `supported / total` mandatory checks with supporting evidence.
- One proportional verdict bar where segment widths are the counts and the whole equals the evaluation total (stated as `whole = N evaluations`). `Failed` is a hatched segment labelled `Failed (status)`, never a verdict colour.
- One proportional evidence-coverage bar over the canonical evidence states (Supported / Partially supported / Missing evidence / Contradicted); the whole equals all mandatory checks.
- A binary `✓ / ○` state list (role active, configuration published, evaluations recorded, failed count). Achievement is shown by ticks, not by celebratory copy.
- No interpretive sentences, progress claims, or opinion labels anywhere in the panel.

### 5.4 Recent evaluations
- Last 5 evaluations.
- Columns/fields: time, verdict, score, confidence, config version, status, action.
- Row click opens detail.
- If failed: show Failed status and safe reason category.

### 5.5 Role intelligence highlights
- Max 3-5 highlights.
- Each highlight must be version-labeled and evidence-based.
- Examples (only when data exists): "Mandatory requirement most often failed: SQL (7 of 24 evaluations, v3)"; "Most common gap: production deployment evidence (9 evaluations, v3)".
- No charts required; simple bars/lists allowed later.

### 5.6 Role snapshot (side panel)
- Job title, location/employment type if present.
- Mandatory requirements count/list preview.
- Preferred requirements count/list preview.
- Notice period rule summary.
- Strictness.
- "Edit configuration" CTA.

## 6. Actions

| Action | Placement | Result |
|---|---|---|
| View evaluations | Primary CTA | History page |
| Open evaluation | Recent row | Evaluation detail |
| Edit configuration | Secondary/side panel | Configuration page |
| View intelligence | Highlights panel | Intelligence page |
| Switch role | Global switcher/menu | Confirm dialog -> new active role |
| Pause/archive | Overflow menu | Confirm -> lifecycle change, clears assignment |
| Set as active (from roles page) | Role management | Sets global active-role assignment; role must have Active lifecycle |

## 7. States

- **Loading:** shell + skeleton blocks.
- **No active role:** setup state (separate spec section in 03).
- **No evaluations:** summary shows zeros; recent list replaced by empty state; intelligence highlights replaced by "Not enough data yet".
- **Partial failure:** show available blocks; failed block shows inline error.
- **Role switched elsewhere (confirmed exceptional behaviour):** banner "Active role changed in another environment. Refresh to view the current active role." Primary action: "Refresh shared context". The web does not silently switch. Real-time push sync is [Future].

## 8. Responsive behavior

- Desktop >= 1200px: two-column.
- Tablet 768-1199px: stacked; summary cards wrap 2x2.
- Mobile < 768px: single column; recent evaluations as cards; overflow menu for actions.

## 9. Accessibility

- H1: role name.
- Summary cards use text labels and values.
- Status chips include text.
- Table rows keyboard-focusable.
- Banners use `role="status"`/`alert` appropriately.

## 10. Data dependencies (implementation handoff)

- `GET /api/v1/active-role`
- `GET /api/v1/roles/{roleId}`
- `GET /api/v1/roles/{roleId}/configurations` (latest published)
- `GET /api/v1/roles/{roleId}/evaluations?limit=5&configVersionId=latestPublished`
- `GET /api/v1/roles/{roleId}/intelligence?configVersionId=latestPublished` (or derived summary endpoint)

All endpoints require auth and org scoping.
