# Quiet companion validation

## Local regression checks

The test tools were installed outside the repository. No application dependency, build configuration, browser permission or service was added.

```powershell
$env:NODE_PATH="$env:TEMP\paperclip-brand-check\node_modules"
node design/companion/sync.cjs --check
node landing/tests/validate.js
node web/tests/validate.js
node Naukri_Automation/naukri-extension/tests/validate.js
node Naukri_Automation/naukri-extension/tests/validate-content.js
node design/companion/check-browser.cjs
git diff --check
```

- Sync check passed. The four jsdom suites passed 97/97, 103/103, 148/148 and 88/88 respectively, 436 checks in total. These include prior copy, role, evaluation, popup and content workflow checks.
- Chrome via playwright-core 1.56.1 passed the browser check. Tested hero clearance and reduced motion at 320, 390, 480, 640, 767, 768, 860, 1024, 1025, 1366 and 1920 CSS pixels. Checked the desktop greeting finishes, does not repeat on return, and cancels on scroll, a synthetic visibility event and live reduced motion. One sprite request across the greeting and the next 500ms. All ten visible SVG views rendered differently from the hidden cell at 16, 24, 32, 48 and 192px.
- Checked the hero's empty accessibility snapshot, non-focusable decorative markup, keyboard FAQ activation, waitlist anchor, keyboard sign-in, route removal and popup role recovery. Repeated the latter workflows with the SVG request aborted. Inspected rendered artwork and mobile, web and popup placements. No mascot output is required for a control, error or operational message.
- Browser coverage uses local files and the existing mock seams. No live sign-in, unpacked extension session, real tab background throttling, physical screen reader, non-Chromium browser, field telemetry or candidate usability session was tested. No interview or recording workflow exists to test.

## Size and runtime

Node gzip measured 2,333 raw bytes and **839 compressed bytes** for the SVG. Each application bundles one local copy. The landing JavaScript grew from 1,888 to 2,181 compressed bytes (+293). The web app grew from 16,848 to 17,099 (+251). Popup CSS grew by 80 compressed bytes, with no added extension JavaScript. The configured server's compression and cache headers may differ.

The first trial switched SVG fragments and produced three local requests. The final landing strip uses one URL and two finite transform animations. In a 500ms desktop window during the greeting, median Chrome main-thread task time fell from 25.13ms with background-position animation to 0.97ms with transforms. The pre-feature reference measured 0.20ms. These are DevTools Performance TaskDuration differences, not a direct GPU or total CPU measurement. After the greeting Chrome reported zero running companion animations. No rendering loop or extra application render call was introduced. No full render-count profile was taken.

## Timing comparison

Each row is a median of five fresh Chrome contexts per version, with no artificial network or CPU throttling. An in-memory Playwright route fulfilled the existing static files in alternating before/after order. For the reference, landing HTML and CSS excluded only the companion additions, retaining the uncommitted Geist and logo work. The original landing JavaScript and web JavaScript/CSS came from the local baseline commit. No public site or backend was called.

| View | Largest contentful paint, ms | Layout shift | Keyboard event duration, ms | Sprite requests |
|---|---:|---:|---:|---:|
| Landing, 1366 × 900 | 1796 → 1776 | 0.00008 → 0.00008 | 32 → 48 | 0 → 1 |
| Landing, 390 × 844 | 1680 → 1692 | 0 → 0 | 16 → 24 | 0 → 1 |
| Web sign-in, 1366 × 900 | 124 → 124 | 0 → 0 | 24 → 24 | 0 → 1 |

Event Timing measured one synthetic keyboard interaction per run, Enter on the first FAQ or End in the sign-in field. It is not field INP. The FAQ times rose by one or two 8ms reporting increments. This sample cannot establish the cause or rule out a regression. LCP ranges overlapped on all three views.

Separate sequential file-URL runs using the same screen sizes gave LCP medians of 2376 → 2716ms, 2140 → 2596ms and 116 → 120ms respectively. Keyboard durations were 24 → 24, 32 → 24 and 32 → 24ms. JS heap samples in KiB were 836 → 837, 835 → 835 and 1247 → 1248. These runs used the transform implementation before the final motion preference listener refinement. The discrepancy between local file and in-memory timings warrants checking the deployed route with real caching and network conditions. Performance neutrality is unverified. Extension timings were not benchmarked.

## Files in this change

- New central files in `design/companion/` include `companion.svg`, `sync.cjs`, `check-browser.cjs`, `preview.html`, `README.md` and `validation.md`.
- Landing edits in `landing/` cover `index.html`, `styles.css`, `app.js` and `tests/validate.js`. Added `assets/companion.svg`.
- Web edits in `web/` cover `app.js`, `styles.css` and `tests/validate.js`. Added `assets/companion.svg`.
- Popup edits in `Naukri_Automation/naukri-extension/` cover `popup.css` and `tests/validate.js`. Added `companion.svg`. This is the redesigned extension identified in PROJECT_STATUS.md and the web module documentation. The older top-level extension and reference prototypes were left alone.
- Pre-existing logo, font and social image changes remain separate from the mascot work.
