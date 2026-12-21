# 08 — Design System (Website v1)

**Status:** Implementation-ready specification for the website.  
**Canonical token sources:** `Naukri_Automation/naukri-extension/colors.css`, `typography.css` (unmodified).  
**Reference implementation:** `design/prototype/styles.css` (low-fidelity, isolated).  
**Prerequisite:** Read `07_VISUAL_DESIGN_DIRECTION.md` for intent; this document defines the concrete system.

## 1. Token layers

```text
Layer 1  Brand primitives      (existing extension token files — source of truth)
Layer 2  Semantic aliases      (--text, --surface, --focus-ring, --border, ...)
Layer 3  Component tokens      (button, chip, banner, table, modal)
Layer 4  Component CSS         (classes in production stylesheets)
```

Production web CSS **must not hardcode hex values in components**. If a new use appears, add a semantic alias in Layer 2 and mirror it into the shared token files through the normal brand-change process. The prototype already follows this rule using copied tokens.

## 2. Colour tokens (inherited)

| Group | Token | Value | Web use |
|---|---|---|---|
| Identity | `--c-ink` | `#202A29` | Primary button, active nav text, prominent headings, score |
| Identity | `--c-paper` | `#F3F1E9` | App background, text on primary |
| Structure | `--c-silver` | `#D8DAD3` | Borders, dividers, score track |
| Text | `--c-graphite` | `#343B3A` | Body and headings |
| Text | `--c-sage` | `#666F69` | Secondary text, captions |
| Muted | `--c-eucalyptus-muted` | `#A9B7AA` | Subtle accent |
| Surface | `--c-white` | `#FFFFFF` | Cards, modals, dropdowns |
| Surface | `--c-grey-soft` | `#ECEDE8` | Table header, hover, disabled bg |
| Surface | `--c-eucalyptus-pale` | `#E9EEE8` | Selected/active surface |
| Surface | `--c-grey-muted` | `#AEB5AC` | Disabled content, strong border |
| Success | `--c-success` / `--c-success-bg` | `#356B50` / `#E8F1EA` | Supported evidence, Active chip, positive banners |
| Warning | `--c-warn` / `--c-warn-bg` | `#94601E` / `#F7F0E2` | Partial evidence, draft/unpublished, paused |
| Error | `--c-error` / `--c-error-bg` | `#A64A45` / `#F7ECEA` | Conflict, failed, destructive |
| Info | `--c-info` / `--c-info-bg` | `#42677A` / `#EAF1F4` | Guidance, links, focus ring |
| Neutral | `--c-slate-neutral` | `#58635D` | Unverified, insufficient, unknown |
| Neutral | `--c-sage-grey` | `#666F69` | Missing/not-found evidence |

Semantic aliases used by the prototype: `--bg`, `--surface`, `--text`, `--text-muted`, `--border`, `--primary`, `--primary-hover`, `--focus-ring`, `--link`, `--success`, `--warn`, `--error`, `--info`.

## 3. Typography tokens (inherited)

- `--font-primary`: IBM Plex Sans, system-ui fallback stack.
- `--font-mono`: IBM Plex Mono, ui-monospace fallback stack.
- Weights: 400 regular, 500 medium, 600 semibold, 700 bold (exceptional only).
- Scale used by web app UI: page title 24–32px/1.2 (600); section heading 15–18px/1.3 (600); body 14–16px/1.45–1.5 (400); caption/label 12px (500–600); metadata 12px mono (400).
- Uppercase label tracking 0.8px. No justified text. Reasoning copy max-width 760px.
- Mono is restricted to IDs, versions, timestamps, engine/rubric metadata. Never use mono for prose.

## 4. Space, shape, elevation

| Token | Value | Use |
|---|---|---|
| Space 1 | 4px | Chip internal gap, dot-to-label gap |
| Space 2 | 8px | Button gap, field gap in grids |
| Space 3 | 12px | Form grid gap, card inner rhythm |
| Space 4 | 16px | Card padding, modal body padding |
| Space 5 | 24px | Main padding, section gap |
| Space 6 | 32px | Major section separation |
| Radius sm | 6px | Buttons, inputs, banners, chips |
| Radius md | 8px | Cards, modals |
| Shadow card | `0 1px 2px rgba(32,42,41,.05)` | Card separation |
| Shadow modal | `0 12px 40px rgba(32,42,41,.18)` | Dialog only |
| Topbar height | 60px | Sticky global shell |
| Side nav width | 220px (180px at ≤900px) | Primary navigation |
| Content max | 1400px | Main content area |

## 5. Component inventory

| Component | Purpose | Key states | Prototype reference |
|---|---|---|---|
| App shell | Topbar + side nav + main | Authenticated / no-active-role nav | `shell()` in `app.js` |
| Brand lockup | Approved logomark + wordmark artwork | Default only | `.brand img.mark/.word` |
| Role switcher | Shows current active role, opens switch dialog | Populated / "No active role" | `#openRoleSwitcher` |
| Side nav | Workspace, Evaluations, Intelligence, Configuration, Roles, Settings | Active / hover / disabled (no active role) | `.nav-item` |
| Page header | Title, subtitle, primary actions | With/without actions | `.page-header` |
| Banner | System state + optional next action | info / warn / error | `.banner` |
| Metric card | Count summary with context note | Default / empty (handled by banner) | `.card.metric` |
| Data table | Evaluations, roles, requirements | Header / hover / empty | `table` |
| Chip | Status label (lifecycle, version, proposal) | active / draft / paused / archived / neutral | `.chip` |
| Verdict dot + label | Status without colour-only meaning | strong / partial / notrec / insufficient / failed / unknown | `.dot`, `.verdict` |
| Button | Primary / secondary / ghost / danger | hover / focus / disabled / pressed | `.btn` |
| Form field | Label, control, hint, inline error | default / focus / error | `.field` |
| Filter bar | Version/verdict/scope selects | applied / cleared | `.filters` |
| Key–value list | Metadata display | default | `.kv` |
| Empty state | Heading + explanation + one action | no evaluations / no matches / not enough data | `.empty` |
| Confirmation dialog | Explicit consequence before state change | open / confirmed / cancelled | `.modal` |
| Divider / section head | Structural separation | default | `.divider`, `.section-head` |

## 6. Component contracts

### 6.1 Buttons
- One filled `.btn.primary` per view; secondary buttons outlined; `.btn.ghost` for in-page text actions.
- `.btn.danger` is reserved for archive/reset and is always confirmed.
- Focus: 2px `--focus-ring` outline, 2px offset. Hover: `--surface-hover` for secondary, `--primary-hover` for primary.
- Disabled controls use `--c-disabled-bg` and `--c-disabled-content`, with `aria-disabled` and no pointer action.

### 6.2 Chips and status
- Non-interactive, single-line, 12px/500, 3px × 8px padding, pill radius.
- Always pair status colour with its word: "Active", "Draft", "Paused", "Archived", "Unpublished changes", "Proposal", "Simulated".
- Version chips use mono `vN`; never say "latest" without a number and date.

### 6.3 Banners
- One concern per banner; structure = bold title + one sentence + optional single action.
- `info` for guidance/setup/no-evaluations; `warn` for draft/unpublished, role switched elsewhere, expired session; `error` for failed evaluation, config conflict, auth unavailable.
- Banners appear directly under the page header, above metrics/tables.

### 6.4 Tables
- Semantic `<table>` with `<thead>`/`<tbody>`; `th` uses 12px/600 muted on `--c-grey-soft`.
- Row hover `--surface-hover`; one bottom hairline `--c-silver`. No zebra striping, no inline averages.
- Column order for evaluations: ID (mono, non-identifying), Time, Verdict, Score, Confidence, Config, Status, action. Full evidence and reasoning live on detail.
- Empty state replaces the table body, never renders a header-only table.

### 6.5 Evaluation detail
- Header: evaluation ID (mono), pinned version + publish date, "not recalculated" note.
- Summary grid: Verdict, Score (/100 or —), Confidence, Knockout.
- Then mandatory requirements → preferred requirements → experience/notice → strengths/gaps → reasoning → metadata.
- Requirement table columns: Requirement, Result, Evidence, Impact, Notes.
- Language must distinguish `Missing evidence` from `Not met` / `Contradicted`, and `Unknown` from `Failed`.

### 6.6 Dialogs
- `role="dialog"`, `aria-modal="true"`, `aria-label` = title.
- Title names action; body states consequence in 1–2 sentences; buttons = Confirm / Cancel (or Close).
- Cancel is default focus; Escape, backdrop click, and Close cancel without mutating state.
- Used for: set active, switch, activate lifecycle, reactivate, restore, publish, save/discard draft, pause, archive, clear active role, reset prototype.

### 6.7 Forms
- Visible `<label>` for every control; helper text in 12px muted below; inline validation adjacent to the field.
- Multi-line requirements use one item per line; parsing is shown in helper text.
- No auto-save to a published version. Editing a published config creates draft changes; only Publish creates a version.

## 7. Content patterns

| Pattern | Copy rule |
|---|---|
| Version reference | `Configuration vN`, mono `vN`, with publish date when it changes meaning. |
| Evaluation pinning | "Evaluated against Configuration vN (published date). This record was not recalculated." |
| Lifecycle activation consequence | "Draft becomes Active. The global active role does not change." |
| Set-active consequence | "This role becomes the global active role for the website and extension. The previous role is not re-selected automatically. Only Active lifecycle roles can be assigned; publishing is separately required before evaluations." |
| Pause/archive consequence | "Clears the active assignment. Existing evaluation records remain unchanged." |
| Missing evidence | "Missing evidence" with note "Insufficient Evidence, not a confirmed absence." |
| Failed evaluation | "Evaluation failed. No score or verdict was fabricated." Score shows `—`. |
| Privacy | "Identity data: not retained by Paperclip." |
| Prototype marking | "Prototype only. Simulated data." in shell; "Simulated" chips on fake profile/org. |

## 8. Accessibility checklist (definition of done)

- [ ] Contrast meets WCAG AA for all token pairings used.
- [ ] Every interactive element has a visible focus ring and is keyboard reachable.
- [ ] Dialogs trap focus, support Escape, and name themselves for screen readers.
- [ ] Status is conveyed in text, not colour or dot alone.
- [ ] Tables use semantic headers; filters and selects have visible labels.
- [ ] Empty states include a next action and are not dead ends.
- [ ] `prefers-reduced-motion` respected for any dialog transition.
- [ ] No candidate identity fields rendered anywhere.

## 9. Implementation mapping

| Production concern | Source to use |
|---|---|
| Colour/type primitives | Shared extension token files (import or build-time copy; do not fork values) |
| Web-only layout/space tokens | This document §4 |
| Component structure/classes | `07_VISUAL_DESIGN_DIRECTION.md` + `design/prototype/styles.css` as low-fidelity reference |
| Component behaviour/state | `03_PAGE_SPECIFICATIONS.md`, `04_ACTIVE_ROLE_WORKSPACE.md`, `05_EVALUATION_EXPERIENCE.md` |
| Data shapes/API fields | `architecture/DATA_AND_API_CONTRACTS.md` |
| Privacy copy and constraints | `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md` |
| Unresolved decisions | `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md` |

The prototype CSS is intentionally low-fidelity and must not be shipped as the production stylesheet; production should implement these tokens/components in the web framework's own styling layer.

## 10. Do / Don't

**Do:** reuse tokens; show version context; label status in words; confirm state changes; keep one primary action; use mono for metadata; keep empty states actionable.

**Don't:** introduce new palette values; colour-only status; show scores without evidence/context; call missing evidence a rejection; auto-assign the active role or auto-activate the lifecycle; recreate the wordmark; display candidate names/photos; recalculate or overwrite historical evaluations.
