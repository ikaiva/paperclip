/**
 * Paperclip extension — popup + API seam regression harness.
 *
 * Runs the REAL popup.html + api.js + popup.js under jsdom with a chrome.*
 * stub, and drives every canonical state from
 * extension-design/04_STATES_AND_COPY.md (spec §2/§3) plus API-seam contracts
 * (payload minimsation, idempotency, failure codes, privacy).
 *
 * Run:
 *   $env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
 *   node tests/validate.js
 *
 * Fictional data only. No network, no storage, no candidate identity data.
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const popupHtml = read('popup.html');
const apiJs = read('api.js');
const popupJs = read('popup.js');
const bgJs = read('background.js');
const manifest = JSON.parse(read('manifest.json'));

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

const dom = new JSDOM(popupHtml, {
  url: 'http://localhost/popup.html',
  runScripts: 'outside-only',
  virtualConsole: vc,
  pretendToBeVisual: true
});
const { window } = dom;
const doc = window.document;

// ------------------------------------------------------------- chrome stub
const chromeState = {
  page: { hasResume: true, platform: 'naukri', isProfilePage: false, cardCount: 3 },
  pageError: false,          // PING throws (no content script / unknown page)
  failActions: new Set(),    // specific message actions throw (no receiver)
  tabUrls: [],
  storage: {}
};

window.chrome = {
  tabs: {
    query: async () => [{ id: 1, url: 'https://www.naukri.com/' }],
    sendMessage: async (_id, msg) => {
      if (chromeState.failActions.has(msg.action)) throw new Error('Could not establish connection.');
      if (msg.action === 'PING') {
        if (chromeState.pageError) throw new Error('Could not establish connection.');
        const p = chromeState.page;
        return {
          hasResume: !!p.hasResume,
          platform: p.platform,
          isProfilePage: !!p.isProfilePage,
          cardCount: typeof p.cardCount === 'number' ? p.cardCount : 0,
          supported: p.platform === 'naukri' || p.platform === 'linkedin'
        };
      }
      // Content-script stand-in: drive the seam exactly as content.js must.
      const api = window.PCExtAPI;
      const idem = 'pc_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      if (msg.action === 'EVALUATE_CARDS') {
        try {
          const out = await api.evaluateCards({
            idempotencyKey: idem,
            platform: chromeState.page.platform,
            cardCount: chromeState.page.cardCount
          });
          return { ok: true, summary: out };
        } catch (e) {
          return { ok: false, code: e && e.code ? e.code : 'eval.failed' };
        }
      }
      if (msg.action === 'RUN_PROFILE_AUDIT') {
        try {
          const out = await api.profileAudit({
            idempotencyKey: idem,
            platform: chromeState.page.platform,
            hasAttachedCv: !!chromeState.page.hasResume
          });
          return { ok: true, audit: out };
        } catch (e) {
          return { ok: false, code: e && e.code ? e.code : 'eval.failed' };
        }
      }
      if (msg.action === 'REFRESH_CONTEXT') {
        await api.refreshContext();
        return { ok: true };
      }
      if (msg.action === 'SET_TRIGGER_VISIBLE') return { ok: true };
      return null;
    },
    create: (o) => { chromeState.tabUrls.push(o.url); }
  },
  storage: {
    local: {
      get: (_k, cb) => cb(chromeState.storage),
      set: (o, cb) => { Object.assign(chromeState.storage, o); if (cb) cb(); }
    }
  },
  runtime: { getManifest: () => ({ version: manifest.version }) }
};

// ------------------------------------------------------------ boot the popup
window.eval(apiJs);
window.eval(popupJs);
doc.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));

const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ helpers
const results = [];
function check(name, ok) { results.push({ name, ok: !!ok }); }
function q(sel) { return doc.querySelector(sel); }
function qa(sel) { return Array.from(doc.querySelectorAll(sel)); }
function text() { return doc.body.textContent.replace(/\s+/g, ' '); }
function has(needle) { return text().includes(needle); }
function bannerText() { return doc.getElementById('bannerText').textContent; }
function bannerVisible() { return !doc.getElementById('stateBanner').classList.contains('hidden'); }
function bannerAction() { return doc.getElementById('bannerAction'); }
function primary() { return doc.getElementById('primaryBtn'); }
function primaryDisabled() { return primary().disabled; }
function alertEl() { return doc.getElementById('statusAlert'); }
function api() { return window.PCExtAPI; }
function T() { return window.__PC_POPUP_TEST__; }

async function scenario(opts) {
  opts = opts || {};
  const a = api();
  a.__test.reset();
  if (opts.auth) a.__test.setAuth(opts.auth);
  if (opts.role) a.__test.setRoleScenario(opts.role);
  if ('failure' in opts) a.__test.setFailure(opts.failure);
  if (opts.page !== undefined) chromeState.page = opts.page;
  chromeState.pageError = !!opts.pageError;
  if (opts.failActions) opts.failActions.forEach((x) => chromeState.failActions.add(x));
  else chromeState.failActions.clear();
  T().view.actionBanner = null;
  T().view.inFlight = false;
  doc.getElementById('resultsPanel').classList.add('hidden');
  await T().reloadState();
  await tick();
}

const NAUKRI_CARDS = { hasResume: true, platform: 'naukri', isProfilePage: false, cardCount: 3 };
const NAUKRI_PROFILE = { hasResume: true, platform: 'naukri', isProfilePage: true, cardCount: 0 };
const LINKEDIN_PROFILE = { hasResume: false, platform: 'linkedin', isProfilePage: true, cardCount: 0 };
const UNSUPPORTED = { hasResume: false, platform: 'unsupported', isProfilePage: false, cardCount: 0 };

(async function main() {
  await tick(30); // let the async startup settle

  const T0 = T();
  check('popup initialised (test seam exposed)', !!T0);

  // ============================================================ A. ENTRY
  check('A1 approved logomark artwork present', !!q('img[src="logomark-current.svg"]'));
  check('A2 approved wordmark artwork present (alt Paperclip)',
    !!q('img[src="wordmark-dark.svg"][alt="Paperclip"]'));
  check('A3 canonical tagline', has('Hiring-decision intelligence'));
  check('A4 no JD textarea anywhere', qa('textarea').length === 0 && !q('#jobDescription'));
  check('A5 no API key input (no password field, no geminiApiKey)',
    qa('input[type="password"]').length === 0 && !q('#geminiApiKey'));
  check('A6 no legacy overlapping CTAs', !has('Deep Analyze') && !has('LinkedIn Analyze'));
  check('A7 no legacy verdict vocabulary in UI',
    !has('Worth Opening') && !has('Strong Fit') && !has('Not a Fit') && !has('WORTH OPENING'));
  check('A8 no score/threshold number controls', qa('input[type="number"]').length === 0);
  check('A9 footer states recruiter authority', has('The recruiter makes the final decision.'));
  check('A10 API mode visibly labelled mock',
    doc.getElementById('footerMode').textContent === 'mock' && api().mode === 'mock');
  check('A11 manifest loads api.js before content.js',
    Array.isArray(manifest.content_scripts[0].js) &&
    manifest.content_scripts[0].js[0] === 'api.js' &&
    manifest.content_scripts[0].js[1] === 'content.js');
  check('A12 manifest description has no legacy/JD+Gemini wording',
    !/Gemini|Job Descriptions/i.test(manifest.description));
  check('A13 popup sources carry no legacy secrets/CTAs',
    !/geminiApiKey|X-Gemini-Api-Key|Deep Analyze|Worth Opening|Strong Fit|Not a Fit/i
      .test(popupHtml + popupJs + apiJs));
  check('A14 background refuses provider-key headers',
    /FORBIDDEN_HEADERS/.test(bgJs) && /x-gemini-api-key/.test(bgJs));
  check('A15 popup.js declares only canonical verdicts',
    ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence']
      .every((v) => popupJs.includes(`'${v}'`)));
  check('A16 canonical failure copy present in controller',
    popupJs.includes('No score or verdict was fabricated.'));
  check('A17 canonical not-recalculated copy present',
    popupJs.includes('This result was not recalculated.'));

  // ================================================= B. DEFAULT SESSION
  await scenario({});
  check('B1 chip shows Signed in', doc.getElementById('authChipText').textContent === 'Signed in');
  check('B2 chip uses text + dot (not colour alone)', !!q('.auth-dot'));
  check('B3 no state banner in healthy state', !bannerVisible());
  check('B4 role card visible when authenticated',
    !doc.getElementById('roleCard').classList.contains('hidden'));

  // ====================================================== C. ROLE CARD
  check('C1 label Global active role', has('Global active role'));
  check('C2 role title rendered', doc.getElementById('roleTitle').textContent === 'Senior Backend Engineer');
  check('C3 configuration version exact', doc.getElementById('roleConfig').textContent === 'Configuration v3');
  check('C4 lifecycle chip Active', doc.getElementById('roleStatus').textContent === 'Active');
  check('C5 synced caption shown', /Synced/.test(doc.getElementById('roleSynced').textContent));
  check('C6 refresh action available', !!q('#refreshRoleBtn') && q('#refreshRoleBtn').textContent === 'Refresh shared context');
  check('C7 manage-in-web action available', !!q('#manageRoleBtn'));
  check('C8 no role selector dropdown in popup', qa('select').length === 0);

  // =================================================== D. CONTEXT STRIP
  check('D1 platform Naukri supported', doc.getElementById('ctxPlatform').textContent === 'Naukri — supported');
  check('D2 page: candidate cards detected', doc.getElementById('ctxPage').textContent === 'Candidate cards detected');
  check('D3 readiness Ready to evaluate', doc.getElementById('ctxReadiness').textContent === 'Ready to evaluate');
  check('D4 primary label Evaluate visible candidates',
    doc.getElementById('primaryLabel').textContent === 'Evaluate visible candidates');
  check('D5 primary enabled in valid context', !primaryDisabled());
  check('D6 no disabled reason in valid context', doc.getElementById('primaryReason').classList.contains('hidden'));

  // ========================================================= E. SETTINGS
  doc.getElementById('toggleSettingsBtn').click();
  await tick();
  check('E1 settings panel opens', !doc.getElementById('settingsPanel').classList.contains('hidden'));
  check('E2 aria-expanded true', doc.getElementById('toggleSettingsBtn').getAttribute('aria-expanded') === 'true');
  check('E3 open web app settings link', has('Open web app settings'));
  check('E4 refresh shared context in settings', has('Refresh shared context'));
  check('E5 sign out visible when authenticated',
    !doc.getElementById('signOutBtn').classList.contains('hidden'));
  check('E6 in-page trigger toggle labelled [Proposal]',
    has('Show in-page evaluation trigger') && has('[Proposal]'));
  check('E7 settings note: keys are server-side', has('server-side'));
  check('E8 no API key field inside settings',
    !q('#settingsPanel input[type="password"]') && !q('#settingsPanel input[type="text"]'));
  check('E9 extension version read-only',
    doc.getElementById('extVersion').textContent === 'v' + manifest.version);
  doc.getElementById('closeSettingsBtn').click();
  await tick();
  check('E10 settings panel closes', doc.getElementById('settingsPanel').classList.contains('hidden'));

  // ===================================================== F. AUTH STATES
  await scenario({ auth: 'Expired' });
  check('F1 expired banner copy exact',
    bannerVisible() && bannerText() === 'Your session expired. Sign in again to continue.');
  check('F2 expired banner action Sign in', bannerAction().textContent === 'Sign in');
  check('F3 role card hidden when auth blocked',
    doc.getElementById('roleCard').classList.contains('hidden'));
  check('F4 primary disabled when expired', primaryDisabled());
  check('F5 chip reads Expired', doc.getElementById('authChipText').textContent === 'Expired');

  await scenario({ auth: 'Unauthenticated' });
  check('F6 unauthenticated banner copy exact',
    bannerVisible() && bannerText() === 'Sign in to Paperclip to evaluate candidates against your global active role.');
  check('F7 unauthenticated chip reads Sign in',
    doc.getElementById('authChipText').textContent === 'Sign in');
  check('F8 sign out hidden when unauthenticated',
    doc.getElementById('signOutBtn').classList.contains('hidden'));
  check('F9 primary disabled when unauthenticated', primaryDisabled());

  await scenario({ auth: 'Unavailable' });
  check('F10 unavailable banner copy exact',
    bannerVisible() && bannerText() === "Paperclip can't verify your sign-in right now. Try again.");
  check('F11 unavailable action Retry', bannerAction().textContent === 'Retry');
  check('F12 unavailable chip reads Unavailable',
    doc.getElementById('authChipText').textContent === 'Unavailable');

  await scenario({ auth: 'Unauthenticated' });
  await T().signIn();
  await tick();
  check('F13 sign-in recovery returns Signed in',
    doc.getElementById('authChipText').textContent === 'Signed in');
  check('F14 banner cleared after recovery', !bannerVisible());

  // ==================================================== G. ROLE STATES
  await scenario({ role: 'none' });
  check('G1 no-active-role copy exact in card',
    doc.getElementById('roleEmpty').textContent ===
    'No active role is selected. Create or activate a role in the web app.');
  check('G2 no-active-role banner copy exact',
    bannerVisible() && bannerText() === 'No active role is selected. Create or activate a role in the web app.');
  check('G3 banner action Open web app', bannerAction().textContent === 'Open web app');
  check('G4 primary disabled with reason',
    primaryDisabled() &&
    doc.getElementById('primaryReason').textContent ===
    'No active role is selected. Create or activate a role in the web app.');
  check('G5 never auto-selects a fallback role', T().view.roleCtx.role === null);
  check('static companion only decorates the visible empty role',
    !doc.getElementById('roleEmpty').classList.contains('hidden') &&
    /\.role-empty::before\s*\{[^}]*companion\.svg#icon/.test(read('popup.css')) &&
    fs.existsSync(path.join(root, 'companion.svg')));

  await scenario({ role: 'switched' });
  check('companion hidden after role returns', doc.getElementById('roleEmpty').classList.contains('hidden'));
  check('G6 role-switched banner copy exact',
    bannerVisible() && bannerText() === 'Your active role changed elsewhere. Refresh shared context before evaluating.');
  check('G7 action Refresh shared context', bannerAction().textContent === 'Refresh shared context');
  check('G8 role card flagged stale',
    doc.getElementById('roleCard').classList.contains('role-stale'));
  check('G9 primary blocked until refresh', primaryDisabled());
  await T().refreshContext();
  await tick();
  check('G10 refresh clears stale', T().view.roleCtx.stale === false);
  check('G11 banner gone after refresh', !bannerVisible());
  check('G12 primary re-enabled after refresh', !primaryDisabled());

  await scenario({ role: 'unusable' });
  check('G13 unusable banner copy exact',
    bannerVisible() && bannerText() === "The active role can't be used for evaluation right now.");
  check('G14 lifecycle chip Paused with bad class',
    doc.getElementById('roleStatus').textContent === 'Paused' &&
    doc.getElementById('roleStatus').classList.contains('chip-bad'));
  check('G15 primary disabled for unusable role', primaryDisabled());

  await scenario({ role: 'unpublished' });
  check('G16 unpublished shows Configuration unavailable.',
    doc.getElementById('roleConfig').textContent === 'Configuration unavailable.');
  check('G17 config-missing banner copy exact',
    bannerVisible() &&
    bannerText() === 'This role has no published configuration version. Publish a configuration in the web app before evaluating.');
  check('G18 primary disabled without published config', primaryDisabled());

  // ================================================== H. PLATFORM STATES
  await scenario({ page: NAUKRI_PROFILE });
  check('H1 profile page readiness + label',
    doc.getElementById('ctxPage').textContent === 'Profile detected' &&
    doc.getElementById('primaryLabel').textContent === 'Run profile audit' &&
    !primaryDisabled());

  await scenario({ page: LINKEDIN_PROFILE });
  check('H2 LinkedIn supported platform',
    doc.getElementById('ctxPlatform').textContent === 'LinkedIn Recruiter — supported');
  check('H3 LinkedIn primary is Run profile audit',
    doc.getElementById('primaryLabel').textContent === 'Run profile audit' && !primaryDisabled());

  await scenario({ page: UNSUPPORTED });
  check('H4 unsupported platform strip', doc.getElementById('ctxPlatform').textContent === 'Unsupported page');
  check('H5 unsupported banner copy exact',
    bannerVisible() && bannerText() === "This page isn't supported for Paperclip evaluation.");
  check('H6 unsupported readiness + disabled primary',
    doc.getElementById('ctxReadiness').textContent === 'Unsupported' && primaryDisabled());
  check('H7 unsupported reason copy',
    doc.getElementById('primaryReason').textContent ===
    "This page isn't supported for Paperclip evaluation.");

  await scenario({ pageError: true });
  check('H8 unknown page copy', doc.getElementById('ctxPlatform').textContent === 'Unknown');
  check('H9 unknown page reason copy',
    doc.getElementById('primaryReason').textContent === "Paperclip couldn't identify this page.");
  check('H10 unknown readiness Unknown',
    doc.getElementById('ctxReadiness').textContent === 'Unknown');

  await scenario({ page: { ...NAUKRI_CARDS, cardCount: 0 } });
  check('H11 no cards -> Incomplete data readiness',
    doc.getElementById('ctxReadiness').textContent === 'Incomplete data');
  check('H12 incomplete-data reason copy',
    doc.getElementById('primaryReason').textContent ===
    "There isn't enough candidate information to run this evaluation.");

  // ============================================= I. CARD EVALUATION FLOW
  await scenario({ page: NAUKRI_CARDS });
  primary().click();
  await tick(40);
  check('I1 results panel visible after run',
    !doc.getElementById('resultsPanel').classList.contains('hidden'));
  check('I2 context line pinned to role + version',
    doc.getElementById('resultsContext').textContent === 'Against Senior Backend Engineer — v3');
  check('I3 count line evaluated', doc.getElementById('resultsCount').textContent === '3 evaluated');
  const rowText = () => Array.from(doc.querySelectorAll('#resultsList .verdict-chip'))
    .map((c) => c.textContent);
  check('I4 canonical verdict chips rendered',
    rowText().includes('Strong Match') && rowText().includes('Partial Match') &&
    rowText().includes('Insufficient Evidence'));
  check('I5 no legacy verdict chip', !rowText().some((t) => /Strong Fit|Worth Opening|Not a Fit/.test(t)));
  check('I6 score rendered for scored rows',
    Array.from(doc.querySelectorAll('#resultsList .result-score'))
      .some((s) => s.textContent === '82'));
  check('I7 success alert exact', alertEl().textContent === 'Evaluation complete.');
  check('I8 not-recalculated note', has('This result was not recalculated.'));
  check('I9 confidence labelled [Proposal]', has('[Proposal]'));
  check('I10 non-identifying row labels only', /^Candidate 1/.test(
    doc.querySelector('#resultsList .result-label').textContent));

  const toggle = doc.querySelector('#resultsList .result-detail-toggle');
  toggle.click();
  await tick();
  check('I11 View details expands with aria-expanded',
    toggle.getAttribute('aria-expanded') === 'true' &&
    !doc.querySelector('#resultsList .result-detail').classList.contains('hidden'));
  check('I12 detail shows pinned version note',
    doc.querySelector('#resultsList .result-detail').textContent.includes('v3') &&
    doc.querySelector('#resultsList .result-detail').textContent.includes('not recalculated'));

  // fallback path: no content script answers -> popup drives the seam directly
  await scenario({ page: NAUKRI_CARDS, failActions: ['EVALUATE_CARDS'] });
  primary().click();
  await tick(40);
  check('I13 direct seam fallback still renders results',
    !doc.getElementById('resultsPanel').classList.contains('hidden'));

  // failed status
  await scenario({ page: NAUKRI_CARDS, failure: 'failed' });
  primary().click();
  await tick(40);
  check('I14 failed alert copy exact',
    alertEl().textContent === 'Evaluation failed. No score or verdict was fabricated.');
  check('I15 failed shows Failed (status) chip, never a verdict',
    rowText().includes('Failed (status)') &&
    !rowText().some((t) => ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence'].includes(t)));
  check('I16 failed row has no score',
    Array.from(doc.querySelectorAll('#resultsList .result-score')).every((s) => s.textContent === '—'));
  check('I17 failed banner offers Retry',
    bannerVisible() && bannerText() === 'Evaluation failed. No score or verdict was fabricated.' &&
    bannerAction().textContent === 'Retry');
  check('I18 failed count line reads failures',
    doc.getElementById('resultsCount').textContent.includes('failed'));

  // provider unavailable
  await scenario({ page: NAUKRI_CARDS, failure: 'provider' });
  primary().click();
  await tick(40);
  check('I19 provider banner copy exact',
    bannerVisible() &&
    bannerText() === 'The evaluation service is unavailable right now. No score or verdict was fabricated.');
  check('I20 provider failure produced no results panel',
    doc.getElementById('resultsPanel').classList.contains('hidden'));

  // in-flight guard
  await scenario({ page: NAUKRI_CARDS });
  const realEval = api().evaluateCards;
  let release;
  api().evaluateCards = (req) => new Promise((resolve) => {
    release = () => realEval(req).then(resolve);
  });
  primary().click();
  await tick(10);
  check('I21 in-flight label Evaluating...', doc.getElementById('primaryLabel').textContent === 'Evaluating...');
  check('I22 in-flight disables duplicate submit', primaryDisabled());
  release();
  await tick(40);
  api().evaluateCards = realEval;
  check('I23 results appear after in-flight completes',
    !doc.getElementById('resultsPanel').classList.contains('hidden'));

  // ================================================ J. PROFILE AUDIT FLOW
  await scenario({ page: NAUKRI_PROFILE });
  primary().click();
  await tick(40);
  check('J1 audit complete alert', alertEl().textContent === 'Profile audit complete.');
  check('J2 audit results context pinned',
    doc.getElementById('resultsContext').textContent === 'Against Senior Backend Engineer — v3');
  check('J3 audit verdict chip canonical',
    Array.from(doc.querySelectorAll('#resultsList .verdict-chip'))
      .some((c) => c.textContent === 'Strong Match'));

  await scenario({ page: NAUKRI_PROFILE, failure: 'failed' });
  primary().click();
  await tick(40);
  check('J4 audit failure copy exact',
    alertEl().textContent === 'Profile audit failed. No score or verdict was fabricated.');

  await scenario({ page: LINKEDIN_PROFILE, failure: 'incomplete' });
  primary().click();
  await tick(40);
  check('J5 incomplete evidence renders as verdict, not failure',
    Array.from(doc.querySelectorAll('#resultsList .verdict-chip'))
      .some((c) => c.textContent === 'Insufficient Evidence') &&
    alertEl().textContent === 'Profile audit complete.');

  // ============================================ K. API SEAM (contract)
  const a = api();
  await a.__test.reset();
  a.__test.setAuth('Authenticated');
  const me = await a.me();
  check('K1 me() returns user + org + permissions',
    !!me.user.displayName && !!me.org.name && Array.isArray(me.permissions));
  const active = await a.activeRole();
  check('K2 activeRole() shape complete',
    typeof active.assignmentVersion === 'number' && !!active.role && !!active.config && active.stale === false);
  check('K3 configuration version numeric', active.config.version === 3);

  a.__test.setAuth('Expired');
  check('K4 auth.expired code', await rejects(a.me(), 'auth.expired'));
  a.__test.setAuth('Unauthenticated');
  check('K5 auth.unauthenticated code', await rejects(a.me(), 'auth.unauthenticated'));
  a.__test.setAuth('Unavailable');
  check('K6 auth.unavailable code', await rejects(a.me(), 'auth.unavailable'));

  a.__test.setAuth('Authenticated');
  a.__test.setRoleScenario('none');
  check('K7 role.none code', await rejects(a.evaluateCards({ cardCount: 1 }), 'role.none'));
  a.__test.setRoleScenario('switched');
  check('K8 role.switched code', await rejects(a.evaluateCards({ cardCount: 1 }), 'role.switched'));
  a.__test.setRoleScenario('unusable');
  check('K9 role.unusable code', await rejects(a.evaluateCards({ cardCount: 1 }), 'role.unusable'));
  a.__test.setRoleScenario('unpublished');
  check('K10 config.missing code', await rejects(a.evaluateCards({ cardCount: 1 }), 'config.missing'));

  a.__test.setRoleScenario('loaded');
  const first = await a.evaluateCards({ idempotencyKey: 'idem-1', cardCount: 2 });
  const dup = await a.evaluateCards({ idempotencyKey: 'idem-1', cardCount: 2 });
  check('K11 idempotency returns duplicate with existing result',
    dup.duplicate === true && dup.requestId === first.requestId && dup.results.length === 2);
  check('K12 results carry canonical verdicts only',
    first.results.every((r) => ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence'].includes(r.verdict)));

  check('K13 rejects identity field: email',
    await rejects(a.profileAudit({ idempotencyKey: 'x1', platform: 'naukri', email: 'c@example.com' }), 'evaluation.invalid_payload'));
  check('K14 rejects nested identity field: name',
    await rejects(a.profileAudit({ idempotencyKey: 'x2', platform: 'naukri', candidate: { name: 'Asha' } }), 'evaluation.invalid_payload'));
  check('K15 rejects profile URL field',
    await rejects(a.evaluateCards({ idempotencyKey: 'x3', cardCount: 1, profileUrl: 'https://example.com/in/x' }), 'evaluation.invalid_payload'));

  a.__test.setFailure('provider');
  check('K16 provider failure code', await rejects(a.evaluateCards({ cardCount: 1 }), 'provider.unavailable'));
  a.__test.setFailure('failed');
  const failedRun = await a.evaluateCards({ idempotencyKey: 'idem-f', cardCount: 3 });
  check('K17 failed run: status Failed, no verdicts/scores fabricated',
    failedRun.status === 'Failed' && failedRun.results.length === 0);
  a.__test.setFailure(null);

  a.__test.setRoleScenario('switched');
  const vBefore = (await a.activeRole()).assignmentVersion;
  const refreshed = await a.refreshContext();
  check('K18 refresh clears stale and bumps assignment version',
    refreshed.stale === false && refreshed.assignmentVersion > vBefore);

  const audit = await a.profileAudit({ idempotencyKey: 'idem-a', platform: 'naukri', hasAttachedCv: true });
  check('K19 audit pinned to config version + not recalculated-safe',
    audit.configVersion === 3 && audit.pinned === true);
  check('K20 audit declares identity not retained', audit.identityRetained === false);
  const auditJson = JSON.stringify(audit);
  check('K21 audit payload carries no identity fields',
    !/@/.test(auditJson) && !/"(email|phone|profileUrl|name|photo)"/.test(auditJson));

  // ==================================================== L. PRIVACY RENDER
  await scenario({ page: NAUKRI_PROFILE });
  primary().click();
  await tick(40);
  const body = text();
  check('L1 no email address rendered', !/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(body));
  check('L2 no phone number rendered', !/\d{10}/.test(body));
  check('L3 no profile URL rendered', !/linkedin\.com\/in|naukri\.com\/mid|https?:\/\//i.test(body));
  check('L4 non-identifying candidate label only',
    doc.querySelector('#resultsList .result-label').textContent.startsWith('Candidate'));
  check('L5 body text contains no raw http link text', !body.includes('http'));

  // =================================================== M. HARNESS HEALTH
  check('M1 no jsdom/console errors during run', errors.length === 0);
  check('M2 chrome tab create used only for web links (no API calls)',
    chromeState.tabUrls.every((u) => u.startsWith('http://127.0.0.1:4177/')));

  // ---------------------------------------------------------------- report
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  if (failed > 0) {
    results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name));
    if (errors.length) errors.forEach((e) => console.log('  ' + e));
  }
  console.log(`Checks: ${results.length}, passed: ${passed}, failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => {
  console.error('HARNESS ERROR:', e);
  process.exit(2);
});

async function rejects(promise, code) {
  try {
    const v = await promise;
    return v && v.__unexpected === code ? false : false;
  } catch (err) {
    return !!(err && err.code === code);
  }
}
