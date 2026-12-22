# Paperclip — Launch Landing Page (V2)

**Status:** Implemented per the *Landing Page Implementation Master Brief V2* (product, UX, copy, conversion, engineering). Static HTML/CSS/JS — no framework, no build step, no dependencies. The waitlist is a **stub**: the form validates client-side and states honestly that nothing was sent or saved until a backend exists.

**Copy authority:** Section copy in `index.html` is the approved V2 baseline (brief §6), verbatim. The harness (`tests/validate.js`, checks B1/B2) locks those strings against accidental edits.

## Files

| File | Purpose |
|---|---|
| `index.html` | Full page in brief order: nav → hero → problem → product → how it works → differentiation → human story → trust (+ certainty strip) → workflow → final CTA/waitlist → FAQ → footer |
| `styles.css` | Design foundation: tokens in `:root` only (brief §7), IBM Plex Sans + Mono, responsive breakpoints 1024/860/640, reduced-motion, focus states |
| `app.js` | Interactions: mobile menu (aria-expanded + Escape), FAQ accordion, waitlist validation + honest stub, subtle IntersectionObserver reveal (progressive — content visible without JS) |
| `assets/` | Owner-supplied `paperclip_singular_logo.svg` for header, footer and social preview. Favicon and IBM Plex Sans/Mono woff2 + license, copied unmodified from `web/assets` |
| `tests/validate.js` | 96-check acceptance harness mapping to brief §18 + mobile-variant coverage (section M) + OG/social metadata (A6 block) |

## Section-by-section notes

- **Hero** — approved copy + illustrative evaluation interface (role identifier, five canonical verdict chips, coverage bars, knockout callout, `Configuration v3` pin). Labelled *SAMPLE DATA*; captioned as illustrative, not an actual hiring outcome.
- **How it works** — three numbered stages, each with its own interface visual (role definition, evidence breakdown, claim review). The AI first-round interview is labelled a **planned capability** in both copy and visual (brief §17).
- **Human story** — conceptual 48-tile application pool with `#212` highlighted; caption states the tiles are not statistics (no invented performance numbers).
- **Trust — certainty strip** (owner-requested addition on top of the brief): four numbers, every one an invariant of `MASTER_SPEC.md`, explicitly framed as *structural guarantees, not performance statistics*:
  - **100%** of results pinned to their configuration version (spec: every evaluation captures its original configuration version; history is never silently recalculated)
  - **0** fabricated scores/verdicts/evidence on failure (spec: never fabricate results)
  - **5** defined verdict outcomes (Strong Match → Insufficient Evidence)
  - **0** automated rejections (spec: recruiter retains final authority)
  - The page contains no other percentage, no customer stats, no testimonials (harness E2/E10/D5 enforce this).
- **Workflow** — Naukri framed strictly as the *initial integration being developed*; no other platform is named (harness E7).
- **Final CTA** — single dominant conversion point on ink band; every primary CTA on the page says **"Join the waitlist"** and anchors to `#waitlist` (harness D1–D4).

## Waitlist — current behaviour (stub)

- Empty / invalid email → inline error (`aria-invalid` + `aria-live` status).
- Valid email → honest message: **"The waitlist isn't connected yet, your address was not sent or saved."** Never a fake success (harness I9/I10).
- No `fetch`, no storage, no cookies, no analytics, no external requests anywhere in this folder (harness F1–F3).
- `app.js` contains the reserved `loading`/`success` state names and an `INTEGRATION POINT` (`submitWaitlist()`): wire the real endpoint there; never resolve success without a real stored registration.

## Mobile experience (≤767px)

Mobile is a **content variant, not a shrunken desktop**: `.d-only` elements (desktop copy) hide and `.m-only` elements (condensed mobile copy) appear below 767px — visibility-only, so desktop/laptop/tablet rendering, copy and interactions are byte-identical to the approved version. 19 mobile copy variants across hero, problem, product, how-it-works, differentiation, story, trust, workflow and final CTA; product visuals, all five trust principles, FAQ (8 questions) and every material qualification (planned features, Naukri-in-progress, recruiter authority) are retained. Mobile-only layout rules (rhythm, type scale, 48px touch targets, 2-column certainty strip, header-CTA yield ≤480px) live in one scoped `@media (max-width: 767px)` block. Harness section M (8 checks) locks the system.

## Running

```powershell
python -m http.server 4180 --directory landing   # http://127.0.0.1:4180/

# Regression (jsdom from the shared harness install)
$env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
node landing/tests/validate.js                   # → Checks: 81, passed: 81, failed: 0
```

## Known gaps (documented, not faked)

- **`og:image` and `canonical`** — implemented against the confirmed production domain (`https://paperclipbyikaiva.vercel.app`, owner-provided). `og-image-v2.png` is a dedicated 1200×630 composition (source: `og-source.html`, rendered with headless Chrome from the real fonts/tokens/hero mock); full OG + `summary_large_image` Twitter tags and canonical live in the static `<head>`. If the image changes, bump its filename to bust social-cache previews (brief §7).
- **Product screenshots** — no real interface screenshots exist yet; visuals are carefully designed HTML/CSS representations of documented product behaviour, labelled *sample data* (brief §9 permits this when the actual UI is unavailable).
- **Waitlist backend** — pending owner decision on where signups are stored (retention/minimisation: email + timestamp only).
- **Visual/pixel QA** — layout at 1440/1280/768/375 widths is verified by rule inspection and structure checks, not automated browser screenshots (no headless browser in this environment). Manual eyeball recommended before launch.

## Boundaries observed

- Separate surface from the product app (`web/`) — no shared state, no API seam, no candidate data collected or rendered (only the visitor's own email field).
- Brand artwork copied unmodified; colours only via tokens; muted text uses the WCAG-AA-adjusted sage `#666F69` (original brand `#737D76` retained as a non-text token).
- Product claims stay inside `MASTER_SPEC.md`: decision *support*, recruiter keeps final authority, planned features labelled planned, Naukri as initial integration only.
- No commits; all files remain untracked.
