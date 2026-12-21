const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'app.css'), 'utf8');

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push('jsdomError: ' + e.message));
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

const dom = new JSDOM(html, {
  url: 'http://localhost/',
  runScripts: 'outside-only',
  virtualConsole: vc,
  pretendToBeVisual: true
});
const { window } = dom;
window.eval(appJs);
const doc = window.document;
const ext = window.PC_EXT;

const results = [];
const text = () => doc.body.textContent.replace(/\s+/g, ' ');
const has = needle => text().includes(needle);
const popupText = () => {
  const el = q('#popupRoot');
  return el ? el.textContent.replace(/\s+/g, ' ') : '';
};
const popupHas = needle => popupText().includes(needle);
function check(name, ok) { results.push({ name, ok: !!ok }); }
function q(sel) { return doc.querySelector(sel); }
function qa(sel) { return Array.from(doc.querySelectorAll(sel)); }
function click(sel) {
  const el = q(sel);
  if (!el) { check('element exists: ' + sel, false); return false; }
  el.click();
  return true;
}
function set(id, value) {
  const el = doc.getElementById(id);
  if (!el) { check('element exists: ' + id, false); return; }
  el.value = value;
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
}
function setCheck(id, value) {
  const el = doc.getElementById(id);
  if (!el) { check('element exists: ' + id, false); return; }
  el.checked = value;
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
}
function scenario(opts) {
  ext.reset();
  Object.keys(opts || {}).forEach(key => ext.state[key] = opts[key]);
  ext.render();
}
function finish() { ext.finishRequest(); }
function primaryDisabled() { const b = q('[data-action="primary"]'); return !b || b.disabled || b.getAttribute('aria-disabled') === 'true'; }

// 1. Entry state and redesigned popup
check('simulator loads with fictional-data label', has('Isolated design artifact · fictional data only'));
check('popup shows approved brand artwork', !!q('img[src="assets/wordmark-dark.svg"]'));
check('popup opens into active role', has('Senior Backend Engineer') && has('Configuration v3') && has('Shared with web'));
check('context strip reports backend connection state', has('Platform') && has('Naukri') && has('Authenticated') && has('3 candidate cards'));
check('primary action is contextual on search results', has('Evaluate 3 candidate cards'));
check('primary action is enabled in valid context', !primaryDisabled());
check('old local JD textarea is removed', !q('#jobDescription') && !q('#cfgTitle'));
check('old Gemini key input is removed', !q('#geminiApiKey') && !q('input[type="password"]'));
check('old overlapping CTAs are removed', !has('Deep Analyze') && !has('LinkedIn Analyze'));
check('legacy verdict vocabulary is removed', !has('Worth Opening') && !has('Strong Fit') && !has('Not a Fit'));
check('popup privacy note is present', has('Identity data: not retained by Paperclip.'));
check('prototype contains no production storage/API calls', !/chrome\.storage|X-Gemini-Api-Key|api\/analyze-profile|api\/evaluate/.test(appJs));
check('simulator uses copied unmodified token files', fs.existsSync(path.join(root, 'assets/colors.css')) && fs.existsSync(path.join(root, 'assets/typography.css')));
check('simulator uses local font override', css.includes('IBM Plex Sans') && q('link[href="assets/fonts.css"]'));

// 2. Settings reflects the backend-authoritative model
click('[data-action="toggle-settings"]');
check('settings panel opens', has('Backend authoritative · no local role config'));
check('settings states Gemini key is server-side', has('Server-side only in production'));
check('BYOK is marked as open decision D6', has('Open decision D6'));
check('permission narrowing is marked proposal', has('Narrow to supported platforms') && has('Proposal'));
click('.icon-btn[data-action="toggle-settings"]');
check('settings panel can close', !has('Backend authoritative · no local role config'));

// 3. Authentication states
set('scenarioAuth', 'Expired');
check('expired auth banner shown', has('Session expired') && has('Sign in again'));
check('expired auth disables evaluation', primaryDisabled());
click('[data-action="sign-in"]');
check('expired auth can be recovered', has('Authenticated') && !has('Session expired') && !primaryDisabled());
set('scenarioAuth', 'Unauthenticated');
check('unauthenticated banner shown', has('Not signed in'));
check('unauthenticated disables evaluation', primaryDisabled());
set('scenarioAuth', 'Unavailable');
check('unavailable API banner shown', has('Paperclip API unavailable') && has('Retry connection'));
check('unavailable API disables evaluation', primaryDisabled());
click('[data-action="retry"]');
check('retry restores simulated connection', !has('Paperclip API unavailable') && !primaryDisabled());

// 4. Active role, assignment, and configuration states
set('scenarioRole', 'none');
check('no-active-role setup state shown', has('No active role') && has('Setup required'));
check('no-active-role action explains next step', has('Set an active role in the web workspace first.') && primaryDisabled());
set('scenarioRole', 'archived');
check('archived role cannot be assigned', has('Archived roles cannot be assigned') && primaryDisabled());
set('scenarioRole', 'unpublished');
check('active role may exist without published config', has('Platform Engineer') && has('No published configuration'));
check('missing published config blocks evaluations', has('Publish a configuration before evaluations can run.') && primaryDisabled());
set('scenarioRole', 'switched');
check('role-switched-elsewhere banner shown', has('Role switched elsewhere') && has('Refresh shared context'));
check('role switch requires explicit refresh', has('Senior Backend Engineer') && !has('Platform Engineer'));
click('[data-action="refresh-context"]');
check('refresh shared context updates role explicitly', popupHas('Platform Engineer') && !popupHas('Role switched elsewhere'));
check('refresh shows new role evaluation readiness', has('No published configuration'));
scenario({ role: 'backend', draft: true });
check('unpublished draft is visible in popup', has('Unpublished changes') && has('Unpublished configuration changes'));
check('draft does not change published version used', has('Evaluations continue to use Configuration v3'));
check('draft does not block evaluation', !primaryDisabled());
setCheck('scenarioDraft', false);

// 5. Platform awareness
set('scenarioPage', 'naukri-profile');
check('Naukri profile switches primary action', has('Audit this profile'));
check('Naukri profile shows floating audit trigger', !!q('[data-action="audit-profile"]'));
check('floating trigger states active-role context', has('Uses active role') || has('Candidate 01') && has('Backend Engineer'));
set('scenarioPage', 'linkedin');
check('LinkedIn Recruiter is identified', has('LinkedIn Recruiter') && q('#browserUrl').textContent.includes('linkedin.com'));
check('LinkedIn action is profile-specific', has('Audit LinkedIn profile'));
set('scenarioPage', 'unsupported');
check('unsupported page has no floating trigger', !q('[data-action="audit-profile"]'));
check('unsupported page disables action with reason', has('This page is not supported by Paperclip.') && primaryDisabled());

// 6. Card evaluation flow and all result states
scenario({ page: 'naukri-search', result: 'completed' });
click('[data-action="primary"]');
check('card evaluation shows loading state', has('Working…') && has('Evaluating against the active role') && q('[data-action="primary"]').disabled);
check('cards show processing state during loading', has('Processing…'));
finish();
check('completed badges use canonical verdicts', has('Strong Match · 82') && has('Partial Match · 61') && has('Insufficient Evidence'));
check('results summary is version-pinned', has('Latest evaluation') && has('Configuration v3') && has('not recalculated'));
check('results summary counts canonical verdicts', has('Strong Match') && has('Not Recommended') && has('Insufficient Evidence'));
check('results summary links to web history', has('Open history in web'));
scenario({ page: 'naukri-search', result: 'failed' });
click('[data-action="primary"]'); finish();
check('failed evaluation has no fabricated verdict', has('Evaluation failed') && has('No score or verdict was fabricated.'));
check('failed card evaluation injects no verdict badges', qa('.verdict-badge').length === 0);
scenario({ page: 'naukri-search', result: 'provider' });
click('[data-action="primary"]'); finish();
check('provider failure is reported honestly', has('Provider unavailable') && has('The evaluation provider was unavailable.'));
check('provider failure injects no verdict badges', qa('.verdict-badge').length === 0);
scenario({ page: 'naukri-search', result: 'incomplete' });
click('[data-action="primary"]'); finish();
check('incomplete data yields insufficient evidence badges', qa('.verdict-badge').filter(b => b.textContent.includes('Insufficient Evidence')).length === 3);
scenario({ page: 'naukri-search', result: 'knockout' });
click('[data-action="primary"]'); finish();
check('knockout produces Not Recommended verdict', has('Not Recommended · 34'));
scenario({ page: 'naukri-search', result: 'duplicate' });
click('[data-action="primary"]'); finish();
check('duplicate request protection is shown', has('Duplicate request protected'));
scenario({ page: 'naukri-search', result: 'loading' });
click('[data-action="primary"]');
check('explicit loading scenario stays in progress', has('Working…') && !!q('[data-action="complete-now"]'));
click('[data-action="complete-now"]');
check('manual completion resolves loading state', !has('Working…') && has('Strong Match · 82'));

// 7. Profile audit modal
scenario({ page: 'naukri-profile', result: 'completed' });
click('[data-action="audit-profile"]');
check('audit modal opens in loading state', has('Preparing assessment') && has('Evaluating structured evidence'));
check('loading modal states config version', has('Configuration v3') && has('published 10 May 2026'));
finish();
check('audit modal renders completed assessment', has('Assessment · Candidate 01') && has('Strong Match') && has('82 / 100'));
check('audit modal labels confidence as proposal', has('Confidence') && has('Proposal'));
check('audit modal shows mandatory evidence table', has('Mandatory requirements') && has('Supported') && has('Missing evidence'));
check('audit modal separates evidence from verdict', has('Missing evidence is not a confirmed absence.'));
check('audit modal states no recalculation', has('not recalculated'));
check('audit modal states privacy rule', has('Identity data: not retained by Paperclip.'));
check('audit modal has copy and web actions', has('Copy assessment') && has('Open in web'));
click('[data-action="copy"]');
check('copy action gives feedback', has('Assessment copied to clipboard in this simulation.'));
doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
check('Escape closes audit modal', !has('Assessment · Candidate 01'));
scenario({ page: 'linkedin', result: 'failed' });
click('[data-action="audit-profile"]'); finish();
check('failed audit modal has no score or verdict fabrication', has('Evaluation failed') && has('No score or verdict was fabricated.') && !has('82 / 100'));
scenario({ page: 'naukri-profile', result: 'provider' });
click('[data-action="audit-profile"]'); finish();
check('provider audit modal is explicit', has('Evaluation provider unavailable'));
scenario({ page: 'naukri-profile', result: 'incomplete' });
click('[data-action="audit-profile"]'); finish();
check('incomplete audit modal uses Insufficient Evidence', has('Insufficient Evidence') && has('—') && has('Low'));
check('incomplete audit explains missing evidence', has('Missing evidence is not a confirmed absence.'));
scenario({ page: 'naukri-profile', result: 'knockout' });
click('[data-action="audit-profile"]'); finish();
check('knockout audit modal shows Not Recommended', has('Not Recommended') && has('Missing core .NET backend evidence'));
check('knockout remains separate from weighted score', has('Knockout rules') && has('34 / 100'));

// 8. Reset and no identity leakage
set('scenarioAuth', 'Expired');
set('scenarioRole', 'none');
set('scenarioPage', 'unsupported');
set('scenarioResult', 'failed');
click('[data-action="reset"]');
check('reset restores active role and auth', has('Senior Backend Engineer') && has('Authenticated') && !primaryDisabled());
check('reset restores search page and no modal', has('Evaluate 3 candidate cards') && !q('[role="dialog"]'));
check('no email addresses rendered', !/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text()));
check('no phone numbers rendered', !/\b\d{5}[\s-]?\d{5}\b/.test(text()));
check('no profile URLs rendered outside simulator chrome', !text().includes('profile/C-01'));
check('candidate labels are non-identifying', has('Candidate 01') && !has('Asha') && !has('Rahul'));

const failed = results.filter(r => !r.ok);
console.log(`Checks: ${results.length}, passed: ${results.length - failed.length}, failed: ${failed.length}`);
failed.forEach(r => console.log('FAIL: ' + r.name));
errors.forEach(e => console.log('ERROR: ' + e));
if (failed.length || errors.length) process.exitCode = 1;
