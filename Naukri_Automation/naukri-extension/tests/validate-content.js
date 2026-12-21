/**
 * Paperclip extension — in-page content script regression harness.
 *
 * Runs the REAL content.js + content.css under jsdom against the bundled
 * simulated host pages (test-naukri-page.html, test-candidate-profile.html,
 * test-linkedin-profile.html) with api.js as the backend seam, and drives the
 * message contract (PING / EVALUATE_CARDS / RUN_PROFILE_AUDIT / REFRESH_CONTEXT)
 * plus every canonical state from extension-design/04_STATES_AND_COPY.md.
 *
 * Run:
 *   $env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
 *   node tests/validate-content.js
 *
 * Fictional data only. No network, no storage, no candidate identity data is
 * produced by Paperclip surfaces (host-page fixture text is not extension UI).
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const apiJs = read('api.js');
const contentJs = read('content.js');
const contentCss = read('content.css');
const popupJs = read('popup.js');
const popupHtml = read('popup.html');
const manifest = JSON.parse(read('manifest.json'));

const results = [];
function check(name, ok) { results.push({ name, ok: !!ok }); }

const allErrorLists = [];

// --------------------------------------------------------------- env factory
function createEnv(opts) {
  opts = opts || {};
  const html = opts.fixture
    ? fs.readFileSync(path.join(root, opts.fixture), 'utf8')
    : '<!DOCTYPE html><html lang="en"><head><title>page</title></head><body></body></html>';

  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  allErrorLists.push(errors);

  const dom = new JSDOM(html, {
    url: opts.url,
    runScripts: 'outside-only',
    virtualConsole: vc,
    pretendToBeVisual: true
  });
  const { window } = dom;

  // jsdom has no layout: approximate innerText with text content so the
  // extraction helpers behave like they do in a real browser.
  Object.defineProperty(window.Element.prototype, 'innerText', {
    configurable: true,
    get() { return this.textContent; },
    set(v) { this.textContent = v; }
  });

  let listener = null;
  window.chrome = {
    runtime: { onMessage: { addListener: (fn) => { listener = fn; } } }
  };

  if (!opts.skipApi) {
    window.eval(apiJs);
    if (opts.configure) opts.configure(window.PCExtAPI);
  }
  window.eval(contentJs);

  const env = {
    window,
    doc: window.document,
    errors,
    q: (sel) => window.document.querySelector(sel),
    qa: (sel) => Array.from(window.document.querySelectorAll(sel)),
    text(sel) {
      const e = sel ? window.document.querySelector(sel) : window.document.body;
      return e ? e.textContent.replace(/\s+/g, ' ') : '';
    },
    settle(ms) {
      return new Promise((r) => setTimeout(r, ms == null ? 40 : ms));
    },
    send(request, ms) {
      const timeout = ms || 4000;
      return new Promise((resolve, reject) => {
        if (!listener) { reject(new Error('no message listener')); return; }
        let done = false;
        const timer = setTimeout(() => {
          if (!done) { done = true; reject(new Error('timeout: ' + request.action)); }
        }, timeout);
        const ret = listener(request, { id: 1, url: opts.url }, (resp) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve(resp);
        });
        void ret; // sync handlers already answered via sendResponse
      });
    }
  };
  return env;
}

const NAUKRI = 'https://www.naukri.com/job-list-software-developer-407891';
const PROFILE = 'https://www.naukri.com/candidate-profile-test-4211';
const LINKEDIN = 'https://www.linkedin.com/recruiter/talent/abc-123';

const VERDICTS = ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence'];

(async function main() {
  // =========================================================== A. STATIC
  check('A1 content.js free of legacy secrets/endpoints/verbs',
    !/X-Gemini-Api-Key|api\/evaluate|analyze-profile|Strong Fit|Worth Opening|Not a Fit|geminiApiKey|Deep Analyze/i
      .test(contentJs));
  check('A2 content.js free of legacy message actions',
    !/SCRAPE_CANDIDATES|INJECT_EVALUATIONS|START_DEEP_AUDIT|START_LINKEDIN_AUDIT/.test(contentJs));
  check('A3 content.css uses tokens only (no hex colours)',
    !/#[0-9a-fA-F]{3,8}\b/.test(contentCss) && /var\(--c-/.test(contentCss));
  check('A4 content.js declares all canonical verdicts',
    VERDICTS.every((v) => contentJs.includes(`'${v}'`)));
  check('A5 cross-surface copy parity (popup + content share 04 strings)',
    [
      'Your active role changed elsewhere. Refresh shared context before evaluating.',
      'Evaluation failed. No score or verdict was fabricated.',
      'Profile audit failed. No score or verdict was fabricated.',
      'No active role is selected. Create or activate a role in the web app.',
      "This page isn't supported for Paperclip evaluation.",
      'This result was not recalculated.',
      'Open web app',
      'Refresh shared context'
    ].every((s) => contentJs.includes(s) && (popupJs.includes(s) || popupHtml.includes(s))));
  check('A6 manifest loads api.js before content.js',
    manifest.content_scripts[0].js[0] === 'api.js' && manifest.content_scripts[0].js[1] === 'content.js');
  check('A7 web workspace origin consistent across surfaces',
    contentJs.includes("http://127.0.0.1:4177/") && popupJs.includes("http://127.0.0.1:4177/"));

  // ================================================== B. CARDS PAGE (Naukri)
  const cards = createEnv({ fixture: 'test-naukri-page.html', url: NAUKRI });
  await cards.settle(60);

  check('B1 cards page gets no floating trigger (popup-driven surface)',
    !cards.q('#pc-trigger'));
  check('B2 cards page gets no page note', !cards.q('#pc-page-note'));
  check('B3 badges absent before evaluation', cards.qa('.pc-badge').length === 0);

  const ping = await cards.send({ action: 'PING' });
  check('B4 PING keeps original four fields',
    ping && typeof ping.cardCount === 'number' && typeof ping.isProfilePage === 'boolean' &&
    typeof ping.hasResume === 'boolean' && (ping.platform === 'naukri' || ping.platform === 'linkedin'));
  check('B5 PING reports 5 detected cards', ping && ping.cardCount === 5);
  check('B6 PING platform naukri + supported + initialised',
    ping && ping.platform === 'naukri' && ping.supported === true && ping.initialised === true &&
    ping.isProfilePage === false && ping.status === 'ready');

  const evalRes = await cards.send({ action: 'EVALUATE_CARDS' });
  check('B7 EVALUATE_CARDS ok with pinned config version',
    evalRes && evalRes.ok === true && evalRes.summary && evalRes.summary.configVersion === 3);
  check('B8 summary carries counts + total',
    evalRes && evalRes.summary && evalRes.summary.total === 5 && evalRes.summary.counts &&
    typeof evalRes.summary.counts.strong === 'number');
  const badges = cards.qa('.pc-badge');
  check('B9 one badge per evaluated card', badges.length === 5);
  const badgeTexts = badges.map((b) => b.textContent.replace(/\s+/g, ' ').trim());
  check('B10 badge verdicts are canonical only',
    badgeTexts.length > 0 && badgeTexts.every((t) =>
      VERDICTS.some((v) => t.includes(v)) || t.includes('Failed')));
  check('B11 no legacy verdict text rendered',
    !badgeTexts.some((t) => /Strong Fit|Worth Opening|Not a Fit|Review|Skip/i.test(t)));
  check('B12 badges are aria-labelled',
    badges.every((b) => (b.getAttribute('aria-label') || b.textContent).length > 0));
  check('B13 no identity text in badges (no email/phone/URL)',
    !badgeTexts.some((t) => /@|\b\d{10}\b|https?:\/\//i.test(t)));

  // failed run: status only, never a verdict
  cards.window.PCExtAPI.__test.setFailure('failed');
  const failedRes = await cards.send({ action: 'EVALUATE_CARDS' });
  check('B14 failed run reported with counts.failed',
    failedRes && failedRes.ok === true && failedRes.summary &&
    failedRes.summary.counts.failed === 5 && failedRes.summary.total === 5);
  const failedBadges = cards.qa('.pc-badge').map((b) => b.textContent.replace(/\s+/g, ' '));
  check('B15 failed run: no verdict badges, only Failed (status)',
    failedBadges.length > 0 &&
    failedBadges.every((t) => t.includes('Failed')) &&
    !failedBadges.some((t) => VERDICTS.some((v) => t.includes(v))));
  check('B16 failed run: no score fabricated in chips',
    !failedBadges.some((t) => /\b\d{2}\b/.test(t)));
  cards.window.PCExtAPI.__test.setFailure(null);

  // =================================================== C. PROFILE PAGE audit
  const prof = createEnv({ fixture: 'test-candidate-profile.html', url: PROFILE });
  await prof.settle(60);

  const trigger = prof.q('#pc-trigger');
  check('C1 profile page mounts floating trigger', !!trigger);
  check('C2 trigger label is canonical `Paperclip` (03 §4.2)',
    trigger && trigger.querySelector('.pc-trigger-label').textContent === 'Paperclip');
  check('C3 trigger aria-haspopup dialog', trigger && trigger.getAttribute('aria-haspopup') === 'dialog');
  check('C4 trigger accessible name describes the action',
    trigger && trigger.getAttribute('aria-label') === 'Paperclip — Run profile audit');

  const pingP = await prof.send({ action: 'PING' });
  check('C5 profile PING: profile detected, no cards',
    pingP && pingP.isProfilePage === true && pingP.cardCount === 0 &&
    pingP.platform === 'naukri' && pingP.supported === true);

  // loading state: hold the seam open
  const apiP = prof.window.PCExtAPI;
  const realAudit = apiP.profileAudit;
  let releaseAudit;
  apiP.profileAudit = (req) => new Promise((resolve) => {
    releaseAudit = () => realAudit(req).then(resolve);
  });
  const pending = prof.send({ action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
  await prof.settle(30);
  const loadingModal = prof.q('#pc-audit-modal');
  check('C6 loading modal opens while audit runs', !!loadingModal);
  check('C7 loading modal shows role + pinned version',
    loadingModal && loadingModal.textContent.includes('Senior Backend Engineer') &&
    loadingModal.textContent.includes('Configuration v3'));
  check('C8 loading modal shows spec step copy',
    loadingModal && loadingModal.textContent.includes('Evaluating against active role'));
  check('C9 loading region is aria-live',
    loadingModal && !!loadingModal.querySelector('[aria-live]'));
  check('C10 trigger shows processing state',
    trigger && trigger.classList.contains('pc-trigger--processing'));
  releaseAudit();
  const auditRes = await pending;
  apiP.profileAudit = realAudit;
  check('C11 RUN_PROFILE_AUDIT ok', auditRes && auditRes.ok === true);

  const modal = prof.q('#pc-audit-modal');
  check('C12 completed modal present with dialog semantics',
    !!modal && modal.querySelector('[role="dialog"]') &&
    modal.querySelector('[role="dialog"]').getAttribute('aria-modal') === 'true');
  check('C13 modal title canonical', prof.text('#pc-modal-title') === 'Paperclip profile audit');
  const modalText = modal ? modal.textContent.replace(/\s+/g, ' ') : '';
  check('C14 pinned configuration version shown',
    modalText.includes('Configuration v3'));
  check('C15 not-recalculated note shown', modalText.includes('This result was not recalculated.'));
  check('C16 verdict + score shown', modalText.includes('Strong Match') && modalText.includes('82'));
  check('C17 confidence tagged [Proposal]', modalText.includes('Proposal'));
  check('C18 evidence states rendered',
    modalText.includes('Supported') && modalText.includes('Partially supported') &&
    modalText.includes('Missing evidence'));
  check('C19 missing-evidence rule shown',
    modalText.includes('Missing evidence is not a confirmed absence.'));
  check('C20 privacy line shown', modalText.includes('Identity data: not retained by Paperclip.'));
  check('C21 knockout section separate from score',
    modalText.includes('Knockout rules'));
  check('C22 mandatory + preferred sections',
    modalText.includes('Mandatory') && modalText.includes('Preferred'));
  check('C23 recruiter-decision boundary shown',
    modalText.includes('The recruiter makes the final decision.'));
  const footerLabels = prof.qa('#pc-modal-footer button').map((b) => b.textContent.trim());
  check('C24 footer actions: Copy assessment / Open web app / Close',
    footerLabels.includes('Copy assessment') && footerLabels.includes('Open web app') &&
    footerLabels.includes('Close'));
  check('C25 trigger aria-expanded true while open',
    trigger.getAttribute('aria-expanded') === 'true');
  check('C26 no identity text in modal (no email/phone/profile URL)',
    !/@|\b\d{10}\b|linkedin\.com\/in|https?:\/\//i.test(modalText));

  // Escape closes and restores focus semantics
  prof.doc.dispatchEvent(new prof.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await prof.settle(20);
  check('C27 Escape closes the modal', !prof.q('#pc-audit-modal'));
  check('C28 trigger aria-expanded false after close',
    prof.q('#pc-trigger').getAttribute('aria-expanded') === 'false');

  // ================================================= D. AUDIT FAILURE STATES
  const st = createEnv({ fixture: 'test-candidate-profile.html', url: PROFILE });
  await st.settle(60);

  st.window.PCExtAPI.__test.setFailure('provider');
  const provRes = await st.send({ action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
  const provModal = st.q('#pc-audit-modal');
  check('D1 provider failure opens modal with exact copy',
    provModal && provModal.textContent.replace(/\s+/g, ' ').includes(
      'The evaluation service is unavailable right now. No score or verdict was fabricated.'));
  check('D2 provider failure offers Retry',
    provModal && Array.from(provModal.querySelectorAll('button'))
      .some((b) => b.textContent.trim() === 'Retry'));
  check('D3 provider failure returns failure code',
    provRes && provRes.ok === false && provRes.code === 'provider.unavailable');
  st.window.PCExtAPI.__test.setFailure(null);

  const st2 = createEnv({ fixture: 'test-candidate-profile.html', url: PROFILE });
  await st2.settle(60);
  st2.window.PCExtAPI.__test.setFailure('failed');
  const failRes = await st2.send({ action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
  const failModal = st2.q('#pc-audit-modal');
  const failText = failModal ? failModal.textContent.replace(/\s+/g, ' ') : '';
  check('D4 failed audit: exact copy',
    failText.includes('Profile audit failed. No score or verdict was fabricated.'));
  check('D5 failed audit: Failed (status), no verdict/score',
    failText.includes('Failed (status)') &&
    !failText.includes('Strong Match') && !/\b82\b/.test(failText));
  check('D6 failed audit returns failure code',
    failRes && failRes.ok === false && failRes.code === 'eval.failed');
  st2.window.PCExtAPI.__test.setFailure(null);

  const st3 = createEnv({ fixture: 'test-candidate-profile.html', url: PROFILE });
  await st3.settle(60);
  st3.window.PCExtAPI.__test.setFailure('incomplete');
  const incRes = await st3.send({ action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
  const incModal = st3.q('#pc-audit-modal');
  check('D7 limited evidence completes as Insufficient Evidence verdict, not failure',
    incModal && incModal.textContent.includes('Insufficient Evidence') &&
    incRes && incRes.ok === true);
  st3.window.PCExtAPI.__test.setFailure(null);

  // Pre-execution incomplete data (04 §2.6/§2.9): the seam refuses the run
  // with code data.incomplete — the modal must show the missing-inputs state.
  const incEnv = createEnv({ fixture: 'test-candidate-profile.html', url: PROFILE });
  await incEnv.settle(60);
  incEnv.window.PCExtAPI.profileAudit = () =>
    Promise.reject(Object.assign(new Error('incomplete'), { code: 'data.incomplete' }));
  const inc2 = await incEnv.send({ action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
  const inc2Modal = incEnv.q('#pc-audit-modal');
  check('D8 incomplete data state: exact copy',
    inc2Modal && inc2Modal.textContent.replace(/\s+/g, ' ').includes(
      "There isn't enough profile information to run this audit."));
  check('D9 incomplete data state: failure code propagated',
    inc2 && inc2.ok === false && inc2.code === 'data.incomplete');

  // ============================================ E. BLOCKED STATES (profile)
  const authEnv = createEnv({
    fixture: 'test-candidate-profile.html',
    url: PROFILE,
    configure: (api) => api.__test.setAuth('Unauthenticated')
  });
  await authEnv.settle(60);
  const authTrigger = authEnv.q('#pc-trigger');
  check('E1 unauthenticated: trigger label `Paperclip — Sign in`',
    authTrigger && authTrigger.querySelector('.pc-trigger-label').textContent === 'Paperclip — Sign in');
  check('E2 unauthenticated: trigger aria-disabled with reason',
    authTrigger && authTrigger.getAttribute('aria-disabled') === 'true' &&
    authEnv.text('#pc-trigger-reason').includes(
      'Sign in to Paperclip to evaluate candidates against your global active role.'));
  authTrigger.click();
  await authEnv.settle(20);
  const authModal = authEnv.q('#pc-audit-modal');
  check('E3 unauthenticated: modal shows canonical sign-in copy',
    authModal && authModal.textContent.replace(/\s+/g, ' ').includes(
      'Sign in to Paperclip to evaluate candidates against your global active role.'));
  check('E4 unauthenticated: modal offers Sign in',
    authModal && Array.from(authModal.querySelectorAll('button'))
      .some((b) => b.textContent.trim() === 'Sign in'));

  const noRoleEnv = createEnv({
    fixture: 'test-candidate-profile.html',
    url: PROFILE,
    configure: (api) => api.__test.setRoleScenario('none')
  });
  await noRoleEnv.settle(60);
  const noRoleTrigger = noRoleEnv.q('#pc-trigger');
  check('E5 no active role: trigger label `Paperclip — Set active role`',
    noRoleTrigger && noRoleTrigger.querySelector('.pc-trigger-label').textContent === 'Paperclip — Set active role');
  noRoleTrigger.click();
  await noRoleEnv.settle(20);
  const noRoleModal = noRoleEnv.q('#pc-audit-modal');
  check('E6 no active role: modal copy exact',
    noRoleModal && noRoleModal.textContent.replace(/\s+/g, ' ').includes(
      'No active role is selected. Create or activate a role in the web app.'));
  check('E7 no active role: modal offers Open web app',
    noRoleModal && Array.from(noRoleModal.querySelectorAll('button'))
      .some((b) => b.textContent.trim() === 'Open web app'));

  const staleEnv = createEnv({
    fixture: 'test-candidate-profile.html',
    url: PROFILE,
    configure: (api) => api.__test.setRoleScenario('switched')
  });
  await staleEnv.settle(60);
  const staleTrigger = staleEnv.q('#pc-trigger');
  check('E8 role switched elsewhere: trigger blocked',
    staleTrigger && staleTrigger.getAttribute('aria-disabled') === 'true');
  check('E9 role switched elsewhere: canonical reason copy (04 role.switchedElsewhere)',
    staleEnv.text('#pc-trigger-reason') ===
    'Your active role changed elsewhere. Refresh shared context before evaluating.');
  staleTrigger.click();
  await staleEnv.settle(20);
  const staleModal = staleEnv.q('#pc-audit-modal');
  check('E10 stale modal shows canonical copy',
    staleModal && staleModal.textContent.replace(/\s+/g, ' ').includes(
      'Your active role changed elsewhere. Refresh shared context before evaluating.'));
  check('E11 stale modal offers Refresh shared context',
    staleModal && Array.from(staleModal.querySelectorAll('button'))
      .some((b) => b.textContent.trim() === 'Refresh shared context'));
  const refreshRes = await staleEnv.send({ action: 'REFRESH_CONTEXT' });
  await staleEnv.settle(30);
  check('E12 REFRESH_CONTEXT clears the stale blocker',
    refreshRes && refreshRes.ok === true &&
    staleEnv.q('#pc-trigger').getAttribute('aria-disabled') !== 'true');

  const cfgEnv = createEnv({
    fixture: 'test-candidate-profile.html',
    url: PROFILE,
    configure: (api) => api.__test.setRoleScenario('unpublished')
  });
  await cfgEnv.settle(60);
  const cfgTrigger = cfgEnv.q('#pc-trigger');
  check('E13 config missing: trigger blocked',
    cfgTrigger && cfgTrigger.getAttribute('aria-disabled') === 'true');
  cfgTrigger.click();
  await cfgEnv.settle(20);
  const cfgModal = cfgEnv.q('#pc-audit-modal');
  check('E14 config missing: modal copy exact',
    cfgModal && cfgModal.textContent.replace(/\s+/g, ' ').includes(
      'This role has no published configuration version. Publish a configuration in the web app before evaluating.'));

  // ==================================================== F. LINKEDIN SURFACE
  const li = createEnv({ fixture: 'test-linkedin-profile.html', url: LINKEDIN });
  await li.settle(60);
  const liTrigger = li.q('#pc-trigger');
  check('F1 LinkedIn profile mounts trigger',
    !!liTrigger && liTrigger.querySelector('.pc-trigger-label').textContent === 'Paperclip');
  const liPing = await li.send({ action: 'PING' });
  check('F2 LinkedIn PING: platform linkedin + profile detected',
    liPing && liPing.platform === 'linkedin' && liPing.isProfilePage === true &&
    liPing.supported === true);
  const liAudit = await li.send({ action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
  const liModal = li.q('#pc-audit-modal');
  check('F3 LinkedIn audit completes with canonical verdict',
    liAudit && liAudit.ok === true && liModal &&
    liModal.textContent.includes('Strong Match'));
  check('F4 LinkedIn modal pinned to Configuration v3',
    liModal && liModal.textContent.includes('Configuration v3'));

  // ============================================ G. UNSUPPORTED / UNKNOWN / NO-SEAM
  const unsup = createEnv({ fixture: null, url: 'https://example.com/jobs/123' });
  await unsup.settle(60);
  check('G1 unsupported page: no trigger', !unsup.q('#pc-trigger'));
  check('G2 unsupported page: exact note copy',
    unsup.text('#pc-page-note').includes("This page isn't supported for Paperclip evaluation."));
  check('G3 unsupported page: Open web app affordance',
    unsup.text('#pc-page-note').includes('Open web app') &&
    !!unsup.q('.pc-page-note-link'));
  check('G4 unsupported page: no badges', unsup.qa('.pc-badge').length === 0);

  const unknown = createEnv({ fixture: null, url: 'https://www.naukri.com/search-nothing' });
  await unknown.settle(60);
  check('G5 unknown detection: exact note copy',
    unknown.text('#pc-page-note').includes("Paperclip couldn't identify this page."));
  check('G6 unknown detection: no trigger', !unknown.q('#pc-trigger'));

  const noSeam = createEnv({
    fixture: 'test-candidate-profile.html',
    url: PROFILE,
    skipApi: true
  });
  await noSeam.settle(60);
  check('G7 seam missing: explicit initialisation failure note',
    noSeam.text('#pc-page-note').includes('Paperclip could not initialise'));
  check('G8 seam missing: no trigger mounted', !noSeam.q('#pc-trigger'));
  const seamPing = await noSeam.send({ action: 'PING' });
  check('G9 seam missing: PING reports initialised false',
    seamPing && seamPing.initialised === false && seamPing.supported === false);

  // ====================================================== H. HARNESS HEALTH
  const leaked = allErrorLists.flat().filter((e) => !/Could not parse CSS|Not implemented/i.test(e));
  check('H1 no jsdom/console errors across environments', leaked.length === 0);

  // ---------------------------------------------------------------- report
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  if (failed > 0) {
    results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name));
    leaked.slice(0, 10).forEach((e) => console.log('  ' + e));
  }
  console.log(`Checks: ${results.length}, passed: ${passed}, failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => {
  console.error('HARNESS ERROR:', e);
  process.exit(2);
});
