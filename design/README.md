# Paperclip — Website Design Phase

This folder contains the website design deliverables. All artifacts are isolated from production code and services.

## Reading order

| # | Document | Purpose |
|---|---|---|
| 01 | `01_EXPERIENCE_ARCHITECTURE.md` | Journeys, states, actions, terminology, activation rule |
| 02 | `02_INFORMATION_ARCHITECTURE.md` | Routes, navigation, no-active-role handling |
| 03 | `03_PAGE_SPECIFICATIONS.md` | Per-page content, actions, empty/error states |
| 04 | `04_ACTIVE_ROLE_WORKSPACE.md` | First destination detailed specification |
| 05 | `05_EVALUATION_EXPERIENCE.md` | Explainable result presentation rules |
| 06 | `06_WIREFRAME_SPECIFICATION.md` | Low-fidelity structural layouts |
| 06A | `06A_PROTOTYPE_VALIDATION.md` | Behavioural validation record (75 checks) |
| 07 | `07_VISUAL_DESIGN_DIRECTION.md` | Visual intent, principles, accessibility, scope |
| 08 | `08_DESIGN_SYSTEM.md` | Tokens, components, contracts, Do/Don't |
| 09 | `09_IMPLEMENTATION_HANDOFF.md` | Build sequence, acceptance criteria, open decisions |

## Prototype

Open `prototype/index.html` (a local static server is recommended for bundled fonts). It uses fictional data only, makes no network calls, and mutates state in memory until reload. See `06A_PROTOTYPE_VALIDATION.md` for covered flows and known limitations.

## Canonical sources

`MASTER_SPEC.md` and `architecture/` are the source of truth for product rules. Design documents must not be read as new product definitions; items not confirmed there are labelled **Proposal**, **Future**, or **assumption** in the relevant document.

Production backend, API, database, extension, auth, deployment, dependencies, and brand assets were not modified during this phase.

## Implementation planning

Implementation planning artifacts are in `../implementation-plan/`. They convert this design phase into a dependency-ordered backlog and a decision/sign-off register without starting production implementation.
