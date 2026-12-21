# 07 — Visual Design Direction (Website)

**Status:** Design direction for website implementation.  
**Applies to:** `design/prototype/` and the future web implementation.  
**Source of truth for brand tokens:** `Naukri_Automation/naukri-extension/colors.css` and `typography.css` (existing, unmodified).

## 1. Direction statement

**A calm, paper-based evidence workspace.** Paperclip's website should read like a well-organised reviewer's desk: warm paper surfaces, ink-green structure, restrained status colour, and typography that makes evidence easier to judge. The interface foregrounds *what the system saw*, *which configuration it used*, and *what state the role is in* — never a persuasive or decorative presentation of an assessment.

The website and extension must feel like the same product. This direction inherits the extension's colour system, type family, status semantics, and terminology; it does not introduce a second visual language.

## 2. Principles

1. **Evidence before score.** Verdict, score, and confidence always appear with evidence status, impact, and reasoning. Score is never the only signal.
2. **Context is persistent.** Active role, lifecycle, and configuration version are visible in the shell or page header wherever they affect meaning.
3. **State is explicit.** Draft / unpublished / published / active / paused / archived are named and colour-coded, but never communicated by colour alone.
4. **Actions are consequential and confirmed.** Set active, switch, activate lifecycle, publish, pause, archive, restore, and discard use a confirmation dialog that states the consequence in plain language.
5. **Quiet by default.** No decorative illustration, gradients, or motion compete with tables, banners, and evidence detail. Low-emphasis metadata recedes; primary actions are the only filled controls.
6. **Privacy is visible.** The UI does not display candidate identity, and says so in evaluation metadata. Aggregates suppress small cohorts.

## 3. Brand continuity

| Element | Rule |
|---|---|
| Logomark / wordmark | Use approved artwork only (`logomark-current.svg` for the logomark, `wordmark-dark.svg` for the wordmark, in prototype assets). Never redraw the wordmark in CSS or HTML text. |
| Primary identity | `--c-ink` (#202A29) for the primary button, active nav treatment, and prominent headings. |
| Surfaces | `--c-paper` (#F3F1E9) app background; `--c-white` cards, modals, dropdowns. |
| Structural lines | `--c-silver` (#D8DAD3) borders/dividers; `--c-grey-soft` (#ECEDE8) table headers and hover. |
| Selected/active surface | `--c-eucalyptus-pale` (#E9EEE8), paired with an ink-green text weight increase — not colour alone. |
| Supporting text | `--c-sage` (#666F69), already darkened in the existing token file to meet WCAG AA. |
| Focus | `--c-focus` / `--c-info` (#42677A) 2px ring with 2px offset on every interactive element. |

Do not introduce new hex values in web components. Add semantic aliases to the shared token set if a new use is needed.

## 4. Typography

- **Family:** IBM Plex Sans for all running text and headings; IBM Plex Mono **only** for structured metadata (evaluation IDs, version numbers, timestamps, engine/rubric references).
- **Weights:** 400 reading, 500 hierarchy/emphasis, 600 component headings and strong labels, 700 reserved for exceptional emphasis.
- **Web scale (app UI, adapted from the extension's display scale):**

| Use | Size / line | Weight | Notes |
|---|---|---|---|
| Page title | 24–32px / 1.2 | 600 | Tracking −0.2px; one per page. |
| Section heading | 15–18px / 1.3 | 600 | Card and panel headings. |
| Body | 14–16px / 1.45–1.5 | 400 | 14px for dense tables, 16px for reading copy. |
| Caption / label | 12px / 1.4 | 500–600 | Uppercase labels use 0.8px tracking. |
| Metadata | 12px mono | 400 | IDs, versions, timestamps. |

- Left-aligned text only; no justified copy. Reading measure for reasoning/summary copy ≈ 760px.
- Self-hosted WOFF2 files are already present in `design/prototype/assets/fonts/` with the SIL OFL licence. Web implementation should host the same files from a shared static asset path.

## 5. Layout and density

- **Desktop shell:** 60px sticky topbar (brand, global role switcher, org/user), 220px fixed left navigation, content area capped at 1400px with 24px padding.
- **Workspace rhythm:** page header → optional banners → four metric cards → two-column body (primary evidence stream + role snapshot).
- **Tables:** full-width, 10–12px vertical cell padding, soft header background, one hairline row divider, hover surface on row. No zebra striping.
- **Cards:** white, 1px silver border, 6–8px radius, very subtle shadow. Elevation is for separation, not decoration.
- **Responsive:** at ≤900px, metric grids collapse to two columns and the body becomes one column; the side navigation narrows to 180px. Further mobile restructuring is a **[Future]** item — the confirmed v1 is recruiter desktop workflow.

## 6. Semantic colour mapping

| Meaning | Token | Visual treatment |
|---|---|---|
| Active lifecycle / active assignment | success + success-bg | Green chip and dot; paired with the word "Active". |
| Published configuration | neutral chip + mono `vN` | Version shown as monospace, with publish date nearby. |
| Draft / unpublished changes | warn + warn-bg | Amber banner and "Unpublished changes" chip. |
| Paused | warn | Amber status chip; never implies active assignment. |
| Archived | grey-soft / sage | De-emphasised chip; read-only history framing. |
| Strong match / Match | success dot | Green dot **plus** verdict label. |
| Partial Match | warn dot | Amber dot plus label. |
| Not Recommended / failed status / conflict | error dot | Brick dot plus label; failed is a status, not a verdict. |
| Insufficient Evidence / unverified / unknown | slate-neutral dot | Slate dot plus explicit "Insufficient Evidence" or "Unknown". |
| Missing evidence (not proven absent) | sage-grey + text | Copy says "Missing evidence", never "Does not have". |

Never rely on the dot colour alone: every status carries a text label for accessibility and for screenshot/print contexts.

## 7. Component behaviour

- **Buttons:** one filled primary per view; secondary buttons are outlined; ghost buttons for "View all"/in-page actions. Destructive actions are text/outline with error colour and always confirmed.
- **Banners:** used for system state (no evaluations, unpublished changes, no published config, failed evaluation, setup state, role switched elsewhere, config conflict, auth unavailable). One message per concern; include a single next action where applicable.
- **Chips:** compact, non-interactive status labels. Interactive selection uses buttons/selects, not chips.
- **Confirmation dialog:** title names the action; body states the consequence in one or two sentences; Confirm/Cancel are explicit. Backdrop click and Close cancel without change.
- **Forms:** labels always visible; helper text below the field; validation shown inline near the field. No placeholder-only labels.
- **Empty states:** heading + one-sentence explanation + one relevant next action. Never a blank page or a dead end.
- **Evaluation detail:** verdict/score/confidence/knockout summary first, then mandatory → preferred → experience/notice → strengths/gaps → reasoning → metadata.

## 8. Motion and sound

- No sound. No entrance animations on data views.
- If implemented, modal/dialog transitions are ≤150ms opacity only, disabled under `prefers-reduced-motion: reduce`.
- Loading states use text and a simple ink-green indicator; never fake partial results.

## 9. Accessibility baseline

- Target WCAG 2.1 AA: contrast-checked tokens (already reflected in the existing colour file), visible focus on all controls, keyboard operable dialogs and tables.
- Semantics: real `<table>` for tabular evidence, `<nav>` for primary navigation, `role="dialog"` + `aria-modal` for confirmations, `aria-disabled` for unavailable nav items.
- Status communicated in text, not colour alone. Do not auto-focus destructive Confirm buttons by default; default focus should be Cancel or the dialog container.

## 10. Coherence with the extension

The website and extension share: role object and lifecycle names, configuration version numbering, evidence-result vocabulary, verdict labels, colour/status semantics, typography, and the "no identity retained" statement. The extension displays results in context; the website is the durable workspace for the same role and versions. A change in the active role on either surface must be reflected on the other.

## 11. Out of scope / future

- Marketing landing page, pricing, or public site visuals — not in the confirmed website scope.
- Brand refresh, new logo, new colour palette, or recreation of the wordmark.
- Candidate photos, names, or identity fields in any view.
- Dark theme, illustration system, data-viz dashboard, or heavy charting — **[Future]**.
- AI-generated imagery or decorative graphics.
- Detailed mobile navigation pattern — **[Future]** (v1 targets recruiter desktop workflows).

## 12. Open visual decisions

| Decision | Current assumption | Needs confirmation |
|---|---|---|
| Mobile breakpoint treatment | Collapse grids; keep left nav until ≤900px, then narrow | Product/design owner |
| Intelligence cohort suppression threshold | Prototype uses proposed 10 completed evaluations | Privacy/product owner |
| Confidence scale labels | Prototype uses proposed High / Medium / Low / Unknown | Backend/product owner |
| Field-level version diff UI | Proposal only; summary comparison in prototype | Product/engineering owner |

Restore target is **confirmed**, not open: Paused/Archived roles restore to Draft by default; activation to Active is a separate explicit action (see `architecture/DEFINITIVE_SYSTEM_ARCHITECTURE.md`).
