# 03 In-Page UI Spec

**Status:** Design-only in-page/injected UI specification.  
**Canonical sources:** `MASTER_SPEC.md` (2.1, 12), `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`, `architecture/DATA_AND_API_CONTRACTS.md`, `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`, `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `design/08_DESIGN_SYSTEM.md`, `extension-design/01_EXTENSION_EXPERIENCE_ARCHITECTURE.md`.

## 1. Purpose

Define the injected UI that appears on supported recruiter platforms. It must be contextual, lightweight, explainable, and non-destructive to the host platform UI.

## 2. Surfaces

| Surface | Where | Purpose |
|---|---|---|
| Card badge | Naukri candidate card/list item | Quick verdict/status summary per candidate. |
| Floating trigger | Supported page edge (Naukri/LinkedIn Recruiter) | Entry point for page/profile audit actions. |
| Audit modal/panel | Overlay anchored to page | Full structured result, loading/error/auth states. |

All surfaces share the same state model and canonical terminology.

## 3. Card badge spec (Naukri)

### 3.1 Placement

- Attached to candidate card container in a consistent, non-overlapping corner/metadata row.
- Does not cover card actions (select, shortlist, view profile).
- If layout is unknown/fragile, fallback to floating trigger only (no badge injection).

### 3.2 Badge content

| State | Badge label | Visual |
|---|---|---|
| Not evaluated | `Evaluate` (action) or no badge until triggered | Neutral outline |
| Requested/Processing | `Evaluating...` | Neutral/info + spinner |
| Completed | Verdict short label + score | Verdict chip/dot + `82` |
| Insufficient Evidence | `Insufficient Evidence` | Neutral/warn semantic, text-first |
| Failed | `Evaluation failed` | Error semantic, text-first |
| Blocked (no auth/role) | `Setup required` | Warn/info, opens modal with blocker |

Verdict short labels:
- `Strong Match`
- `Match`
- `Partial Match`
- `Not Recommended`
- `Insufficient Evidence`

### 3.3 Badge interaction

- Click badge opens audit modal for that candidate.
- Keyboard: focusable, `Enter`/`Space` activates.
- Hover/focus tooltip: "View Paperclip evaluation" (not candidate identity).
- Badge does not auto-run evaluation on page load (user-initiated or explicit batch action only) [Proposal: optional batch action from popup only].

### 3.4 Badge data rules

- No candidate name/photo/URL stored in badge dataset.
- Badge may hold ephemeral evaluation ID and non-identifying local label in memory only.
- On navigation/reload, badges reset unless a safe in-memory session map exists; no persistent candidate mapping.

## 4. Floating trigger spec

### 4.1 Placement and behavior

- Default: bottom-right, above host UI, with safe margin; draggable not required in v1.
- Collapsible to small icon button; expanded label `Paperclip`.
- Hidden in print; respects reduced motion.

### 4.2 Trigger states

| State | Label/icon | Click behavior |
|---|---|---|
| Ready | `Paperclip` | Opens action panel/modal |
| Auth required | `Paperclip — Sign in` | Opens auth-required modal |
| No active role | `Paperclip — Set active role` | Opens no-active-role modal |
| Processing | spinner | Opens progress modal |
| Result available | dot indicator | Opens latest result modal |
| Unsupported context | hidden or disabled | No action |

### 4.3 Trigger accessibility

- `button` element, `aria-haspopup="dialog"`, `aria-expanded` when panel open.
- Visible focus ring; contrast AA.
- Dismiss/close does not remove ability to reopen (unless user disabled in popup local pref [Proposal]).

## 5. Audit modal spec

### 5.1 Structure

1. **Modal header**: "Paperclip evaluation" / "Paperclip profile audit", close button.
2. **Context bar**: platform, active role title, `Configuration vN`, evaluation timestamp/status.
3. **Primary summary**: verdict, score, confidence, knockout indicator.
4. **Evidence sections**: mandatory requirements, preferred requirements, experience, notice period.
5. **Explanation sections**: strengths, gaps, knockout reasons, reasoning.
6. **Audit-only sections**: career/progression evidence, inconsistencies/questions to verify, recommended interview questions.
7. **Footer actions**: Refresh shared context / Retry / Open in web app / Close.

### 5.2 Modal behavior

- `role="dialog"`, `aria-modal="true"`, focus trapped.
- Escape, close button, backdrop click (non-destructive only) close modal.
- Initial focus on close button or primary action.
- No modal stacking; one modal at a time.
- Content scrolls inside modal; header/footer remain visible.

## 6. States

### 6.1 Loading / Requested / Processing

- Show role title and `vN` being used.
- Skeleton/steps: "Collecting candidate information" (local), "Evaluating against active role" (backend), "Preparing result".
- Disable duplicate submit.
- Cancel button only if cancellation is supported by backend [Open decision/Proposal]; otherwise show "You can close this window; evaluation may still complete" only if true.

### 6.2 Success (evaluation)

Show:
- Verdict chip (canonical).
- Score `0-100`.
- Confidence `High/Medium/Low/Unknown` [Proposal scale].
- "Evaluated against Configuration vN (published date)."
- Mandatory requirements table: Requirement | Result | Evidence status | Impact | Notes.
- Preferred requirements table.
- Experience assessment, notice period assessment.
- Strengths, gaps.
- Knockout reasons (explicit "None" when none).
- Explanation/reasoning.
- Metadata (engine version, rubric version, evaluation ID) in small mono.

### 6.3 Success (profile audit)

All evaluation fields plus:
- Career chronology/progression summary.
- Employment consistency observations.
- Technology usage evidence.
- Production experience vs keyword mentions.
- Technical depth.
- Project evidence.
- Areas requiring verification.
- Recommended interview questions.

Must distinguish:
1. Evidence supported by available profile.
2. Claims with insufficient supporting evidence.
3. Potential inconsistencies.
4. Questions requiring human verification.

No accusations of dishonesty.

### 6.4 Failed / error

- Status: `Failed` (not verdict).
- Message: "Evaluation couldn't be completed. No score or verdict was fabricated."
- Show safe error code category if useful (provider unavailable, timeout, conflict).
- Actions: Retry, Refresh shared context, Open web app.
- No partial fabricated score/verdict.

### 6.5 Incomplete data

- Status: `Incomplete data` (or completed with `Insufficient Evidence` verdict if backend completed with that outcome; do not conflate).
- Show missing input categories (e.g., skills, experience, notice period, profile summary) without exposing raw candidate data.
- Action: "Try profile audit" / "Open profile" / "Refresh" as appropriate.

### 6.6 Auth required / expired

- Block evaluation action.
- Message: "Sign in to Paperclip to evaluate against your global active role."
- Actions: Sign in, Open web app.
- No candidate data retained.

### 6.7 No active role / role unusable

- Message: "No active role is selected." or "The active role can't be used for evaluation."
- Action: Open web app to create/activate role.
- Show no evaluation controls.

### 6.8 Role switched elsewhere / config conflict

- Message: "The active role or configuration changed elsewhere. Refresh shared context before continuing."
- Action: Refresh shared context.
- Disable run actions until refreshed.

## 7. Evidence presentation

### 7.1 Evidence status labels

Use exact labels:
- `Supported`
- `Partially supported`
- `Missing evidence`
- `Contradicted`

### 7.2 Requirement row display

| Column | Example |
|---|---|
| Requirement | "Mandatory: React (3+ years)" |
| Result | Met / Not met / Unknown / Insufficient evidence |
| Evidence status | Supported / Partially supported / Missing evidence / Contradicted |
| Impact | Mandatory (knockout) / Preferred / Informational |
| Notes | Short non-identifying explanation |

Rules:
- `Missing evidence` row note: "No supporting evidence found in the available input. This is not a confirmed absence."
- `Unknown` never rendered as `Not met`.
- Knockout reason references the exact mandatory requirement/rule.

## 8. Result sections

Evaluation modal order:
1. Summary (verdict/score/confidence/knockout)
2. Mandatory requirements
3. Preferred requirements
4. Experience and notice period
5. Strengths and gaps
6. Explanation
7. Metadata

Profile audit modal adds before metadata:
8. Career and progression evidence
9. Potential inconsistencies / questions to verify
10. Recommended interview questions

## 9. Copy

Use copy from `04_STATES_AND_COPY.md`. Key in-modal strings:
- "This evaluation uses your global active role."
- "Evaluated against Configuration vN."
- "Missing evidence is not the same as a failed requirement."
- "Paperclip provides hiring-decision intelligence. The recruiter makes the final decision."
- "Evaluation failed. No score or verdict was fabricated."

## 10. Interactions

- Open modal: trigger/badge click.
- Close modal: Esc, close, backdrop.
- Retry: re-runs same action with new Idempotency-Key for a new attempt; same attempt retry uses same key [implementation rule].
- Refresh shared context: refetch auth/active role; update context bar.
- Copy/export: not in v1 (would risk identity persistence) [Proposal: copy non-identifying summary only, explicitly reviewed].
- No drag/drop, no inline editing.

## 11. Accessibility

- Focus trap and restore focus to trigger on close.
- All verdict/status information available as text.
- Tables use `<th>` headers and captions.
- Buttons have visible labels.
- Error banners use `role="alert"`.
- Live progress uses polite `aria-live` region.
- Minimum target size 24px+, preferred 32px+ for icon buttons.
- Color contrast AA; no red/green-only meaning.
- Supports zoom/400% without loss of content.

## 12. What was removed/changed from old injected UI

| Old element | Change | Why |
|---|---|---|
| Dense audit modal with local-JD assumptions | Replaced by role/version-aware modal | Backend active role/config is authoritative. |
| Labels like `WORTH OPENING` / `MAYBE` / `SKIP` / `Strong Fit/Review/Pass` drift | Replaced with canonical verdicts | Cross-surface consistency. |
| Floating audit button always available without context | Context-aware trigger with explicit blocked states | Prevents ambiguous/invalid actions. |
| Local Gemini key / local scoring logic indicators | Removed | Server-side evaluation; no local secret. |
| Any candidate identity persistence in UI state/storage | Removed | Privacy rule. |
| Overlapping/conflicting action labels | One clear action per context | Reduce recruiter confusion. |
| Ambiguous "missing skill" wording | "Missing evidence" / "Insufficient evidence" / "Unknown" | Canonical evidence model. |

## 13. Open decisions / proposals

- [Open decision D2] Auth prompt interaction from content script.
- [Open decision D6] Dev-only diagnostics overlay (non-production).
- [Proposal] Batch card evaluation is initiated from popup; in-page badges show results progressively.
- [Proposal] Confidence displayed as `High/Medium/Low/Unknown` with short definition tooltip.
- [Proposal] No automatic evaluation on page load; explicit user action only.
- [Proposal] In-page panel (side drawer) may replace centered modal on Naukri if it obscures host UI; same content contract.
