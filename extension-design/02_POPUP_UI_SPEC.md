# 02 Popup UI Spec

**Status:** Design-only popup specification.  
**Canonical sources:** `MASTER_SPEC.md` (2.1, 12), `architecture/CANONICAL_PRODUCT_REQUIREMENTS.md`, `architecture/DATA_AND_API_CONTRACTS.md`, `architecture/PRIVACY_AND_SECURITY_ARCHITECTURE.md`, `architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `design/08_DESIGN_SYSTEM.md`, `extension-design/01_EXTENSION_EXPERIENCE_ARCHITECTURE.md`.

## 1. Purpose and constraints

The popup is a lightweight control surface for contextual evaluation. It shows shared context (auth + active role + platform), starts supported actions, and summarizes results. It is not a role editor, not a settings-heavy local app, and not a candidate database.

Constraints:
- Width target 360-400px (compact); max content height with internal scroll for results only.
- Uses existing Paperclip token direction (`design/08_DESIGN_SYSTEM.md`): ink/paper/silver/graphite/sage, semantic status colors, IBM Plex Sans/Mono.
- No local JD textarea, no local API key field in production, no score-weights controls.

## 2. Information architecture

Top to bottom:
1. **Header** — brand, environment label, auth/status affordance.
2. **Active role card** — global active role context.
3. **Context strip** — current platform/page support and extraction readiness.
4. **Primary actions** — one primary, secondary actions.
5. **Results summary** — latest evaluation/audit outcome for current context.
6. **Banners / blockers** — auth, no role, role switched, provider failure, incomplete data.
7. **Settings (minimal)** — only safe local preferences and links.

## 3. Header

| Element | Content | Behavior |
|---|---|---|
| Brand | Paperclip logomark + "Paperclip" | Visual identity only; no recreated wordmark. |
| Subtitle | "Hiring-decision intelligence" or "Active role workspace context" (small) | Static. |
| Auth chip | `Authenticated` / `Expired` / `Sign in` / `Unavailable` | Click opens auth action or retry. |
| Web link icon/button | "Open web app" | Opens active-role workspace or setup route. |

Accessibility: header actions keyboard-focusable; auth chip includes text label, not color only.

## 4. Active role card

### 4.1 Fields (when loaded)

| Field | Source | Display |
|---|---|---|
| Label | fixed | `Global active role` |
| Role title | backend role | Primary text |
| Role status | backend lifecycle | Chip: `Active` only actionable; others shown as blocker if encountered. |
| Configuration version | backend published version | Mono `vN` + published date |
| Last synced | local timestamp of successful fetch | Caption, e.g. "Synced 2 min ago" |
| Role switch notice | assignment version mismatch | Inline warning + refresh action |

### 4.2 Actions

- `Refresh shared context` (ghost) — refetches active role/auth.
- `Manage role in web` (ghost/link) — deep link to web role config.

No role selector dropdown in popup. No inline edit.

## 5. Context strip

Compact row showing:
- **Platform:** `Naukri`, `LinkedIn Recruiter`, `Paperclip web`, or `Unsupported page`.
- **Page context:** `Candidate cards detected`, `Profile detected`, `No supported candidate context`, `Unknown`.
- **Readiness:** `Ready to evaluate`, `Sign in required`, `Active role required`, `Unsupported`, `Incomplete data`.

This prevents user confusion about why primary action is disabled.

## 6. Primary actions

| Action | Shown when | Enabled when | Result |
|---|---|---|---|
| `Evaluate visible candidates` (primary) | Naukri cards context | Authenticated + Active role loaded + published config + supported card context + not in-flight | Starts card evaluation flow; shows per-candidate progress/summary. |
| `Run profile audit` (primary/secondary by context) | Naukri/LinkedIn profile context | Authenticated + Active role + published config + profile extractable | Starts profile audit; shows audit result summary. |
| `Refresh shared context` (secondary) | Always | Online | Refetches auth/role. |
| `Open in web app` (secondary) | Always | Always | Opens web workspace. |

Rules:
- One primary action at a time based on context.
- Disabled actions include visible reason text.
- In-flight: button label becomes `Evaluating...` / `Running audit...` and is disabled; no duplicate submit.

## 7. Results summary

### 7.1 Card evaluation summary (batch)

- Header: `Evaluation results` + count (`3 evaluated`, `1 failed`).
- Context line: `Against <Role title> — vN`.
- List rows (compact):
  - Candidate label: non-identifying local label only (e.g. "Candidate 1", or extracted designation/company if non-identifying policy allows; default to "Candidate N") [Proposal: show designation + experience snippet, never name/photo/URL].
  - Verdict chip.
  - Score (0-100) or `—` for failed.
  - Confidence.
  - One-line reason/gap.
  - `View details` expands inline detail or opens in-page modal.

### 7.2 Profile audit summary

- Verdict, score, confidence, knockout indicator.
- Sections (collapsed/expandable): Strengths, Gaps, Missing evidence, Questions to verify, Recommended interview questions.
- Metadata: role title, `vN`, timestamp, engine/rubric version (small mono).
- "This result was not recalculated." when viewed later from local transient view [if cached in memory only].

### 7.3 Result detail fields

Must show when available:
- Verdict (canonical category)
- Overall score
- Confidence
- Mandatory requirement results (met / not met / missing evidence / unknown)
- Preferred requirement results
- Relevant experience assessment
- Notice period assessment (when applicable)
- Strengths
- Gaps
- Knockout reasons
- Explanation/reasoning
- Evidence status labels
- Evaluation/config/engine/rubric version metadata

## 8. Settings (minimal)

Popup settings contains only:
- `Open web app settings` link.
- `Refresh shared context`.
- `Sign out` (if authenticated).
- Optional local UI preference: `Show in-page evaluation trigger` toggle (local only) [Proposal].
- Extension version (read-only).

Removed from settings: Gemini API key, JD text, scoring weights, backend URL override in production. Dev builds may expose diagnostics behind a non-production flag [Open decision D6/D9].

## 9. Banners

| Banner | Trigger | Message (pattern) | Action |
|---|---|---|---|
| Auth expired | 401/expired token | "Your session expired. Sign in again to continue." | Sign in |
| Unauthenticated | no session | "Sign in to Paperclip to evaluate candidates against your active role." | Sign in |
| No active role | active-role 204/404 | "No active role is selected. Create or activate a role in the web app." | Open web app |
| Role switched elsewhere | assignment version mismatch | "Your active role changed elsewhere. Refresh shared context before evaluating." | Refresh |
| Role unusable | paused/archived/no published config | "The active role cannot be used for evaluation right now. Check role status in the web app." | Open web app |
| Unsupported page | platform unknown | "This page isn't supported for Paperclip evaluation." | Open web app |
| Provider unavailable | 502/provider error | "Evaluation couldn't be completed. No score or verdict was fabricated." | Retry |
| Incomplete data | missing required fields | "There isn't enough candidate information to run this evaluation." | See missing fields |
| Config conflict | 409 | "The role configuration changed. Refresh shared context and try again." | Refresh |

## 10. State-by-state UI

| State | Header/auth | Role card | Primary action | Results area |
|---|---|---|---|---|
| Loading | Skeleton | Skeleton | Disabled | "Loading shared context..." |
| Authenticated + role loaded + supported | Authenticated | Full role card | Enabled | Last result or empty state |
| Authenticated + no active role | Authenticated | Empty state card | Disabled | "No evaluations until an active role is selected." |
| Expired auth | Expired chip | Hidden/disabled | Disabled | Auth banner only |
| Unauthenticated | Sign in | Hidden | Disabled | Sign-in prompt |
| Auth unavailable | Unavailable | Last known none shown; no stale claim | Disabled | Retry banner |
| Unsupported platform | Normal auth state | Normal | Disabled | "Open a supported Naukri or LinkedIn Recruiter page." |
| Incomplete data | Normal | Normal | Disabled/blocked after extract | Missing-data banner |
| Processing | Normal | Normal | In-flight | Progress rows/skeleton |
| Success | Normal | Normal | Enabled | Result summary |
| Failed | Normal | Normal | Retry enabled | Failed banner + no fabricated result |
| Role switched elsewhere | Normal | Warning state | Blocked until refresh | Refresh banner |

## 11. Copy rules

- Use "Evaluate" for candidate-card assessment, "Run profile audit" for deeper audit.
- Use "Active role" (global) not "selected JD".
- Use "Configuration vN" not "version latest".
- Use "Missing evidence" not "missing skill".
- Use "Insufficient Evidence" (verdict) only when evaluation completed with that verdict.
- Use "Failed" only for processing/status failure.
- Never say "AI decided" / "candidate is unfit" / "fake profile" as accusation.
- Always include "No score or verdict was fabricated" on failures.

## 12. Accessibility

- All controls reachable by keyboard; visible focus ring (2px, `--focus-ring`, offset 2px).
- Buttons/links have accessible names; icon-only buttons include `aria-label`.
- Status conveyed by text + icon/chip, not color alone.
- Banners use `role="status"` or `role="alert"` appropriately.
- Expand/collapse result details uses button with `aria-expanded`.
- Contrast meets WCAG AA for token pairings used.
- Motion minimal; respect `prefers-reduced-motion`.
- Result list uses semantic list/table markup; score is not color-only.

## 13. Component list

| Component | Notes |
|---|---|
| `PopupShell` | Header/body/footer layout, max width, scroll regions. |
| `AuthStatusChip` | Auth state + action. |
| `ActiveRoleCard` | Role title, status, vN, synced, refresh/manage actions. |
| `PlatformContextStrip` | Platform + context + readiness. |
| `PrimaryActionBar` | One primary + secondary actions. |
| `StateBanner` | info/warn/error with action. |
| `EvaluationSummaryList` | Batch results. |
| `EvaluationResultCard` | Single result detail. |
| `RequirementEvidenceList` | Mandatory/preferred evidence rows. |
| `MissingEvidenceNotice` | Explicit missing-vs-failed copy. |
| `SettingsFooter` | Minimal links/version. |
| `LoadingSkeleton` | Role card/action/result placeholders. |

## 14. Removed from old popup and why

| Old element | Removal reason |
|---|---|
| JD textarea ("Paste Job Description") | Extension must not own role config; active role/config comes from backend. |
| "Save JD" local action | Local persistence contradicts shared authoritative role model. |
| Gemini API key input + local storage | Production key is server-side; local key storage is a secret/privacy risk (D6). |
| Three overlapping CTAs ("Check Match", "Calculate Score", "Evaluate All Candidates") | Confusing IA; replaced by one context-aware primary action. |
| Local score/threshold controls | Scoring rubric is versioned backend config; not user-tweakable per popup. |
| "Reset" for local JD/config | No local role config to reset. |
| Legacy verdict labels (`WORTH OPENING`/`MAYBE`/`SKIP` etc.) | Replaced by canonical verdicts. |
| Any candidate identity display from stored local data | No candidate identity persistence. |

## 15. Open decisions / proposals

- [Open decision D2] Sign-in flow mechanics in extension.
- [Open decision D6] Dev-only diagnostics/BYOK (non-production only).
- [Open decision D8] Whether boolean search entry appears in popup.
- [Proposal] Show non-identifying candidate label as designation + years experience snippet; never name/photo/URL.
- [Proposal] Local UI toggle for in-page trigger visibility.
- [Proposal] Keep last successful result summary in memory for current popup session only; discard on close.
