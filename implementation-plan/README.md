# Paperclip — Implementation Planning

**Status:** Planning only. No production code, service, database, dependency, auth, deployment, or brand asset is modified by this folder.  
**Date:** 2026-12-17.  
**Current scope:** Website implementation planning, plus the backend dependencies that the website must consume. Extension work is listed only where it is an upstream dependency; the extension UX design phase is complete in `../extension-design/` (specs, validated simulator, and its own implementation handoff).

## Purpose

This folder turns the completed design phase into an engineering-ready plan without starting implementation.

It answers:

1. What should be built, in what order?
2. Which decisions must be signed off before which tasks?
3. Which rules are already confirmed and must not be reopened?
4. Which values are provisional or proposed and need visible labelling in-product until confirmed?

## Source of truth

Use these documents, not the prototype, as the product baseline:

- `MASTER_SPEC.md`
- `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`
- `architecture/DATA_AND_API_CONTRACTS.md`
- `architecture/DEFINITIVE_SYSTEM_ARCHITECTURE.md`
- `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`
- `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`
- `architecture/IMPLEMENTATION_BLUEPRINT.md`
- `architecture/IMPLEMENTATION_ROADMAP.md`
- `design/09_IMPLEMENTATION_HANDOFF.md`

The prototype in `design/prototype/` is a behavioural reference only. Do not import `data.js`, app logic, or inline prototype styles into production.

## Documents

| File | Purpose |
|---|---|
| `BUILD_BACKLOG.md` | Dependency-ordered build backlog with gates, task IDs, acceptance criteria, and definition of done. |
| `DECISION_SIGNOFF.md` | Decision register D1–D10, assumptions A1–A7, confirmed rules, design sign-off checklist, and release gates. |
| `README.md` | This index and usage guardrails. |

## Recommended next action

1. Review and sign off `DECISION_SIGNOFF.md`.
2. Confirm the design baseline in `design/README.md` through `design/09_IMPLEMENTATION_HANDOFF.md`.
3. Use `BUILD_BACKLOG.md` to create the real engineering ticket hierarchy.
4. Start with the decision gate **G0**, then the authoritative role/active-role backend foundation. Do not build web business rules that conflict with backend authority.

## Planning guardrails

- Backend is authoritative for shared state and business rules.
- The website must resolve the same active role and configuration version as the extension.
- No candidate identity or profile data may be persisted, logged, or displayed by web views.
- Published configuration versions are immutable; historical evaluations are never recalculated.
- Confirmed rules are settled. Provisional defaults and proposals must stay visibly labelled until confirmed.
- This folder is not an implementation commit, branch, worktree, or production change.
