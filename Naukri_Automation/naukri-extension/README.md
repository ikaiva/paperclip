# Paperclip Extension — Redesigned UI and Working Model

**Status:** Implemented, mock-backed. This folder now contains the redesigned popup, in-page surfaces, and the shared working model specified in `../../extension-design/` (specs `01`–`04`). No real backend is connected yet: the API seam (`api.js`) runs in `mock` mode and returns responses shaped exactly like `/api/v1` (`architecture/DATA_AND_API_CONTRACTS.md` §3.2), so switching to a live client means replacing the seam's adapter — no view changes.

**Canonical sources:** `MASTER_SPEC.md`, `architecture/`, `extension-design/01`–`04`. User-facing strings are taken verbatim from `extension-design/04_STATES_AND_COPY.md`.

## What changed (redesign vs. previous extension)

| Removed (legacy) | Why | Replaced by |
|---|---|---|
| Local JD textarea, skills, notice-period form | Extension must not own role configuration | Global active role card from the backend (`Configuration vN`) |
| Gemini API key input + local key storage | Provider key is server-side; BYOK is `[Open decision D6]` | Settings note only; background refuses key headers |
| Overlapping CTAs (Deep Analyze / LinkedIn / Evaluate) | Confusing IA | One context-aware primary action |
| Legacy verdicts (`Worth Opening`, `Strong Fit`, `Not a Fit`, …) | Canonical 5 verdicts only | Strong Match / Match / Partial Match / Not Recommended / Insufficient Evidence |
| Legacy endpoints (`/api/evaluate`, `/api/analyze-profile`, …) | Reconciled with `/api/v1` contract | `POST /api/v1/evaluations`, `POST /api/v1/profile-audits` |
| Identity-returning message actions (`SCRAPE_CANDIDATES`, …) | Privacy: no candidate identity crosses surfaces | Minimised payloads only (`{idempotencyKey, platform, cardCount\|hasAttachedCv}`) |

## Architecture

```
popup.html/css/js ──┐
content.js/css ─────┼──► api.js (PCExtAPI seam) ──► mock adapter today
background.js ──────┘        │                        fetch /api/v1 when live
                             └── owns auth, active role, config version,
                                 evaluation outcomes, idempotency, payload
                                 minimsation (forbidden identity fields →
                                 evaluation.invalid_payload)
```

- **`api.js`** — single source of domain truth. States: auth (Authenticated / Expired / Unauthenticated / Unavailable), role scenarios (loaded / none / switched / unpublished / unusable), failure injection (provider / failed / incomplete). `__test` is a harness-only seam; production UI never calls it.
- **`popup.js`** — presentation + orchestration. Renders shared context, computes readiness (`Ready to evaluate` / `Sign in required` / `Active role required` / `Unsupported` / `Incomplete data`), maps error codes to canonical banners, renders results with `Failed (status)` chips that never carry a score or verdict.
- **`content.js`** — in-page surfaces: floating trigger (`Paperclip` ready label, `Paperclip — Sign in`, `Paperclip — Set active role`), card badges, context banner, audit modal (loading / completed / failed / provider-unavailable / incomplete / auth-required / no-active-role / config-missing / stale-context). Escape closes, focus trap, `role="dialog" aria-modal`.
- **`background.js`** — JSON proxy for the future live client; strips provider-key headers, reports error categories only (never raw bodies).
- **`manifest.json`** — `api.js` loads before `content.js`. Host permissions are **unchanged and broad**; narrowing them is `[Proposal — security review required]`.

## Running

```powershell
# Regression suites (jsdom from the shared harness install)
$env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
node tests/validate.js            # popup + API seam  → Checks: 146, passed: 146, failed: 0
node tests/validate-content.js    # content script    → Checks:  88, passed:  88, failed: 0

# Static page / fixture preview (no extension APIs needed)
python -m http.server 4179 --directory Naukri_Automation/naukri-extension
#   http://127.0.0.1:4179/popup.html
#   http://127.0.0.1:4179/test-naukri-page.html        (cards fixture)
#   http://127.0.0.1:4179/test-candidate-profile.html  (profile fixture)
#   http://127.0.0.1:4179/test-linkedin-profile.html   (LinkedIn fixture)

# Load unpacked in chrome://extensions (requires a real backend for live mode)
```

Latest result (2026-12-19): **234/234 checks passing** across both suites.

## Spec adjudications (recorded per AGENTS.md conflict rule)

Three copy conflicts existed between the design specs and the original build brief. Resolved in favour of the canonical copy spec; cosmetic only, no behaviour change:

| Item | Conflict | Resolution |
|---|---|---|
| Role-switch banner | `01` paraphrase "Active role changed elsewhere…" vs `04` `role.switchedElsewhere` "Your active role changed elsewhere…" | **`04` wins** — identical string now used in popup, banner, and modal (cross-surface parity) |
| Web footer action | `02`/`03` "Open in web app" vs `04` `action.openWebApp` "Open web app" | **`04` wins** — one label everywhere (keyed canonical string) |
| Trigger ready label | Build brief "Audit this profile" (invented) vs `03` §4.2 Ready = `Paperclip` | **`03` wins** — label is `Paperclip`; accessible name adds `— Run profile audit` from canonical copy |

Owner may override any of these by editing `extension-design/04_STATES_AND_COPY.md`; tests assert the strings literally.

## Known gaps (no invented data)

- **03 §5.1(6)/§6.3 audit-only sections** (career chronology, inconsistencies, recommended interview questions) are not rendered: the evaluation contract returns no such fields. Needs a backend contract addition before UI work.
- **No evaluation timestamp in context bar** — API returns `publishedAt` (config) only; shows config publish date.
- **`Cancelled`, duplicate `Conflict`, rate-limited/timeout** states have canonical copy and code paths but no backend signal yet; in-flight is guarded with `eval.inflight`.
- **Badge click** opens a card-level result modal (verdict/score/confidence/config) — the card contract carries no evidence rows.
- **Live mode untested** — no `/api/v1` backend exists (gates G1–G3). Mock mode is what the suites validate.
- Visual/contrast checks are manual (jsdom has no layout); fixtures above are for eyeballing.

## Boundaries observed

- No production backend, API, database, auth provider, deployment, dependency, or brand asset modified.
- Brand artwork (`logomark-current.svg`, `wordmark-dark.svg`) used unmodified; colours only via `colors.css` tokens (content.css contains **zero** hex values).
- No candidate identity data is rendered, stored, or logged by any Paperclip surface; payloads are allowlist-asserted before leaving the extension.
- Fictional data only. Host-page fixture names are simulated page content, not Paperclip output.
