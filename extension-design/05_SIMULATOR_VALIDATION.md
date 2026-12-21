# 05 Simulator Validation

**Status:** Behavioural validation record for `prototype/`.  
**Harness:** `prototype/tests/validate.js` (jsdom, no browser required).  
**Run:**

```powershell
$env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
node prototype/tests/validate.js
```

**Result (2026-12-19):** `Checks: 84, passed: 84, failed: 0`.

## What is covered

| # | Area | Checks | Coverage |
|---|---|---|---|
| 1 | Entry state and redesigned popup | 14 | Fictional-data label, approved artwork, active role + configuration v3 on open, contextual primary action, removal of local JD field, local Gemini key input, overlapping CTAs, legacy verdict vocabulary (`Worth Opening`/`Strong Fit`/`Not a Fit`), privacy note, no production storage/API calls in source, unmodified token files, local font override |
| 2 | Settings and backend-authoritative model | 5 | Panel open/close, role source = backend, Gemini key server-side only, BYOK marked `[Open decision D6]`, narrowed host permissions marked `[Proposal]` |
| 3 | Authentication states | 8 | Expired / Unauthenticated / Unavailable banners, action disabled in each, sign-in and retry recovery |
| 4 | Active role and configuration states | 12 | No-active-role setup, archived role not assignable, active role without published config, config required before evaluation, role-switched-elsewhere banner and explicit `Refresh shared context`, unpublished draft visibility without changing the published version |
| 5 | Platform awareness | 6 | Naukri card vs profile actions, floating audit trigger, LinkedIn Recruiter identification, unsupported page disables action with reason and no trigger |
| 6 | Card evaluation flow | 15 | Loading and processing states, canonical verdict badges, version-pinned summary, failed/provider failure with no fabricated score or verdict and no injected badges, insufficient-evidence badges, knockout → `Not Recommended`, duplicate protection, explicit loading scenario with manual completion |
| 7 | Profile audit modal | 17 | Loading state with pinned configuration version, completed assessment, confidence labelled `[Proposal]`, mandatory/preferred evidence tables, missing evidence ≠ confirmed absence, “not recalculated”, privacy rule, copy/web actions and feedback, Escape closes, failed/provider/incomplete/knockout modal states |
| 8 | Reset and identity leakage | 6 | Reset restores seeded state, no modal left open, no email addresses, no phone numbers, no profile URLs, non-identifying candidate labels |

## Invariants asserted

- Only the canonical verdicts appear: Strong Match, Match, Partial Match, Not Recommended, Insufficient Evidence.
- `Failed` is a status; failure never produces a score, verdict, or badge.
- Missing evidence is never rendered as confirmed absence.
- Knockout rules stay separate from the weighted score.
- Results are pinned to a configuration version and marked “not recalculated”.
- No candidate identity data (email, phone, profile URL, real names) is rendered anywhere.
- The extension never owns role truth: settings state backend authority, and no local role mutation exists in source.

## Known limitations

- jsdom validates structure, copy, and state transitions — not pixels, contrast, or layout. Visual checks are manual (`python -m http.server 4178 --directory extension-design/prototype`).
- The simulator is fictional-data only; it exercises states, not real API contracts. Contract behaviour is specified in `01_EXTENSION_EXPERIENCE_ARCHITECTURE.md` §4 and `architecture/DATA_AND_API_CONTRACTS.md`.
- Timing uses short simulated delays; no real provider latency or idempotency store exists.
