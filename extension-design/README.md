# Paperclip — Extension Design Phase

This folder contains the Chrome extension UX redesign deliverables. Every artifact is isolated: no production extension file, backend, API, database, auth, deployment, dependency, or brand asset is modified by this folder.

## Reading order

| # | Document | Purpose |
|---|---|---|
| 01 | `01_EXTENSION_EXPERIENCE_ARCHITECTURE.md` | Purpose, non-goals, working model, backend connection, flows, state matrix, permissions, relationship to the website |
| 02 | `02_POPUP_UI_SPEC.md` | Redesigned popup information architecture, every state, copy rules, accessibility, what was removed and why |
| 03 | `03_IN_PAGE_UI_SPEC.md` | Card badge, floating trigger, audit modal, evidence presentation, accessibility, what changed from the injected UI |
| 04 | `04_STATES_AND_COPY.md` | Canonical state inventory and exact user-facing strings across all extension surfaces |
| 05 | `05_SIMULATOR_VALIDATION.md` | Behavioural validation record for the simulator (84 checks) |
| 06 | `06_IMPLEMENTATION_HANDOFF.md` | Build sequence and acceptance criteria for the future production extension work (planning only) |

## Simulator

`prototype/` is an isolated, browser-run design artifact with fictional data only.

```powershell
python -m http.server 4178 --directory extension-design/prototype
```

Open `http://127.0.0.1:4178/`. Scenario controls at the top switch auth state, active-role state, page type, result state, and draft state. It makes no network calls, touches no storage, and contains no production API/key handling.

Files:

| File | Responsibility |
|---|---|
| `prototype/index.html` | Simulator shell and scenario controls |
| `prototype/app.js` | Popup, page surface, audit modal, state machine (`window.PC_EXT`) |
| `prototype/app.css` | Component styles built on the copied design tokens |
| `prototype/assets/` | Unmodified copies of `colors.css`, `typography.css`, IBM Plex fonts, and approved wordmark/trial artwork |
| `prototype/assets/fonts.css` | Local `@font-face` override so the copied `typography.css` keeps its original `chrome-extension://` URLs unchanged |
| `prototype/tests/validate.js` | Regression harness |

## Validation

```powershell
$env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
node prototype/tests/validate.js
```

Latest result: `Checks: 84, passed: 84, failed: 0`. See `05_SIMULATOR_VALIDATION.md`.

## Canonical sources

`MASTER_SPEC.md` and `architecture/` are the source of truth. These documents restate confirmed rules; they do not create new ones. Items not confirmed there are labelled **[Proposal]** or **[Open decision D#]** — notably the confidence scale (High/Medium/Low/Unknown), the small-cohort suppression threshold (10), development-only BYOK (D6), and narrowed host permissions.

Terminology and visual tokens are shared with the website through `design/08_DESIGN_SYSTEM.md` and the copied token files, so both surfaces read as one product.

## Boundaries

- `Naukri_Automation/naukri-extension/` now contains the **implemented redesign** (user-directed): popup, in-page surfaces, API seam, and tests, built from these specs. Its own record is `../Naukri_Automation/naukri-extension/README.md`. The legacy behaviour it replaced (local JD, BYOK key, legacy verdicts/endpoints) is documented there as removed.
- No backend, API, database, auth provider, deployment, build dependency, or brand asset was modified.
- No candidate identity data appears in any file here.
- Implementation sequencing lives in `06_IMPLEMENTATION_HANDOFF.md` (E1–E7, now implemented mock-backed) and depends on the same gates as `../implementation-plan/BUILD_BACKLOG.md`.
