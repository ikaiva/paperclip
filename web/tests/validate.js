const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const dataJs = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
const apiJs = fs.readFileSync(path.join(root, 'api.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

const dom = new JSDOM(html, {
  url: 'http://localhost/',
  runScripts: 'outside-only',
  virtualConsole: vc,
  pretendToBeVisual: true
});
const { window } = dom;
window.eval(dataJs);
window.eval(apiJs);
window.eval(appJs);
const doc = window.document;

const results = [];
const text = () => doc.body.textContent.replace(/\s+/g, ' ');
const has = (needle) => text().includes(needle);
function check(name, ok) { results.push({ name, ok: !!ok }); }
function q(sel) { return doc.querySelector(sel); }
function click(sel) {
  const el = q(sel);
  if (!el) { check('element exists: ' + sel, false); return false; }
  el.click();
  return true;
}
function route(hashValue) {
  window.location.hash = hashValue;
  window.dispatchEvent(new window.Event('hashchange'));
}
function setVal(sel, v) {
  const el = q(sel);
  if (!el) { check('element exists: ' + sel, false); return; }
  el.value = v;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}
function change(sel, v) {
  const el = q(sel);
  if (!el) { check('element exists: ' + sel, false); return; }
  el.value = v;
  el.dispatchEvent(new window.Event('change', { bubbles: true }));
}
function submit(sel) {
  const el = q(sel);
  if (!el) { check('element exists: ' + sel, false); return; }
  el.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}
function confirmYes() { click('[data-confirm-yes]'); }
function roleByTitle(title) { return window.PC_DATA.roles.find(r => r.title === title); }
function versionByNumber(role, n) { return (role.versions || []).find(v => v.version === n); }

// 1. Workspace and shell
check('opens into active role workspace', has('Senior Backend Engineer') && has('Recent evaluations') && has('Config v3'));
check('active role is shown in shell', has('Active role') && has('Senior Backend Engineer'));
check('nav is active-role scoped', !!q('a[href="#/roles/role_backend/evaluations"]') && !!q('a[href="#/roles/role_backend/intelligence"]'));

// 1a. Workspace truth hero: exact figures, proportional bars, binary states
check('workspace hero is a facts-only panel', !!q('.truth-hero'));
check('hero shows exact evaluation count', q('.figure-value') && q('.figure-value').textContent.trim() === '5' && has('evaluations recorded'));
check('hero shows exact evidence coverage ratio', has('4 / 12') && has('mandatory checks with supporting evidence'));
const segWidths = sel => Array.from(doc.querySelectorAll(sel)).reduce((a, s) => a + parseFloat(s.style.width || '0'), 0);
const verdictSegs = Array.from(doc.querySelectorAll('.verdict-bar .bar-seg'));
check('verdict bar segments sum to the whole', verdictSegs.length >= 4 && Math.abs(segWidths('.verdict-bar .bar-seg') - 100) < 1);
check('verdict bar uses canonical verdict labels', has('Strong Match') && has('Partial Match') && has('Not Recommended') && has('Insufficient Evidence'));
check('failed is presented as a status, not a verdict', has('Failed (status)') && has('no score or verdict'));
check('coverage bar segments sum to all checks', Math.abs(segWidths('.coverage-bar .bar-seg') - 100) < 1);
check('coverage legend shows evidence states', has('Supported') && has('Partially supported') && has('Missing evidence') && has('Contradicted'));
check('milestones render as binary states', doc.querySelectorAll('.state-item.done').length >= 3 && doc.querySelectorAll('.state-item:not(.done)').length >= 1);
check('hero adds no interpretive copy', !has('Your review progress') && !has('Continue reviewing') && !has('ready for your call') && !has('needs your judgement'));

// 1b. Mock API seam is wired and is the only mutation surface
check('index loads the API seam before the app', html.indexOf('api.js') < html.indexOf('app.js'));
check('API seam is exposed to the module', !!window.PCWebAPI);
check('shell labels mock API mode', has('Demo module. Mock API, simulated data.'));
check('app source does not push roles directly', !appJs.includes('data.roles.push'));
check('app source does not assign lifecycle directly', !/r\.lifecycle\s*=(?!=)/.test(appJs));
check('app source does not assign published version directly', !/r\.latestPublishedVersion\s*=(?!=)/.test(appJs));
check('app source does not publish versions directly', !appJs.includes('r.versions.push'));
check('app source delegates publish to the API seam', appJs.includes('api.publishVersion('));
check('API rejects Draft assignment', window.PCWebAPI.setActiveRole('role_data') === false);
check('API rejects Paused assignment', window.PCWebAPI.setActiveRole('role_frontend') === false);
check('API reports current active role', window.PCWebAPI.activeRole().id === 'role_backend');

// 2. Assignment eligibility: Active lifecycle only
click('#openRoleSwitcher');
check('switcher dialog opens', has('Set the active role') && !!q('[role="dialog"]'));
check('switcher excludes Paused role', !has('Frontend Engineer'));
check('switcher excludes unpublished Draft role', !has('Data Analyst'));
check('switcher explains lifecycle-only rule', has('Only Active lifecycle roles are assignable'));
click('[data-modal-close]');

// 3. Roles list and filters
route('#/roles');
check('roles list shows all roles', has('Senior Backend Engineer') && has('Frontend Engineer') && has('Data Analyst') && has('Not published'));
check('roles list distinguishes lifecycle from assignment', has('Active assignment') && has('Not assignable while paused'));
click('[data-role-filter="Paused"]');
check('role lifecycle filter works', q('table').textContent.includes('Frontend Engineer') && !q('table').textContent.includes('Data Analyst') && !q('table').textContent.includes('Senior Backend Engineer'));
click('[data-role-filter="All"]');

// 4. Create -> publish -> activate lifecycle -> set active
route('#/roles/new');
check('create role form present', !!q('#roleCreateForm'));
setVal('#title', 'QA Analyst');
setVal('#jobDescription', 'Design and execute evidence-based test plans.');
submit('#roleCreateForm');
check('create lands on draft configuration', has('No published version yet') && has('QA Analyst') && roleByTitle('QA Analyst').lifecycle === 'Draft');
check('creation does not auto-activate or assign', !has('Global active role') && !roleByTitle('QA Analyst').active);
click('#publishVersion');
check('publish requires confirmation', has('Publish a new version?') && has('not recalculated'));
confirmYes();
const qa = roleByTitle('QA Analyst');
check('publish creates v1 with immutable config snapshot', has('Configuration v1 was published') && qa.latestPublishedVersion === 1 && versionByNumber(qa, 1).config.title === 'QA Analyst');
check('publish does not assign active role', !qa.active && roleByTitle('Senior Backend Engineer').active);
route('#/roles/' + qa.id);
click('[data-confirm-open="activateLifecycle"]');
check('lifecycle activation confirmation distinguishes assignment', has('Activate role lifecycle?') && has('does not change the global active role'));
confirmYes();
check('lifecycle activation does not change assignment', qa.lifecycle === 'Active' && !qa.active && roleByTitle('Senior Backend Engineer').active);
click('[data-activate="' + qa.id + '"]');
check('set-active confirmation shown', has('Set this role as active?') && has('global active role'));
confirmYes();
check('set-active lands on workspace', has('QA Analyst') && has('Recent evaluations') && qa.active);
route('#/roles/' + qa.id + '/evaluations');
check('new role has true-empty evaluations state', has('No evaluations yet') && has('Evaluations run from the Paperclip extension'));

// 5. Switch back; no automatic re-selection
click('#openRoleSwitcher');
click('[data-switch-role="role_backend"]');
check('switch confirmation shown', has('Set this role as active?') && has('not re-selected'));
confirmYes();
check('switch updates workspace', has('Senior Backend Engineer') && has('Recent evaluations') && !qa.active);

// 6. Evaluation history, filters, detail
route('#/roles/role_backend/evaluations');
check('history lists canonical verdicts and IDs', has('EV-2026-00124') && has('Strong Match') && has('Partial Match') && has('Status'));
check('history shows status separately from verdict', has('Failed') && has('Confidence'));
change('#filterVersion', '2');
check('version filter narrows results', has('74') && !has('EV-2026-00124'));
change('#filterStatus', 'Failed');
check('status filter combines with version filter', has('No evaluations match this view') && !!q('#clearEvalFilters'));
click('#clearEvalFilters');
check('clear filters restores all records', has('82') && has('EV-2026-00124'));
route('#/roles/role_backend/evaluations/EV-2026-00122');
check('insufficient evidence detail explains missing evidence', has('Insufficient Evidence') && has('Missing evidence') && has('Proposal'));
route('#/roles/role_backend/evaluations/EV-2026-00119');
check('failed evaluation has no fabricated score or verdict', has('Evaluation failed') && has('No result was fabricated') && has('—'));
check('evaluation metadata comes from data, not hard-coded UI', has('Prototype Engine v1') && has('Rubric v1'));
route('#/roles/role_backend/evaluations/EV-2026-00121');
check('knockout is shown separately from score', has('Missing core .NET backend evidence') && has('Knockout'));

// 7. Intelligence: version scope, proposed threshold, explicit comparison
route('#/roles/role_backend/intelligence');
check('intelligence suppresses small cohort using proposed threshold', has('Role Intelligence') && has('Not enough data to display breakdowns') && has('10'));
change('#intelVersion', '2');
check('intelligence version scope changes', has('v2') && has('Not enough data to display breakdowns'));
change('#intelVersion', 'compare');
check('cross-version comparison is explicit and labelled', has('Cross-version comparison') && q('#intelVersion').value === 'compare' && has('Suppressed (small cohort)'));

// 8. Configuration: history, summary comparison, draft save/discard
route('#/roles/role_backend/configuration');
check('version history present', has('v3') && has('v2') && has('v1') && has('Version comparison'));
click('#runCompare');
check('version comparison is informational and field diff is proposal', has('Informational summary comparison') && has('Proposal'));
const backend = roleByTitle('Senior Backend Engineer');
const originalDesc = versionByNumber(backend, 3).config.jobDescription;
setVal('#cfgDesc', 'Draft-only backend description change.');
check('editing config marks unpublished changes', has('Unpublished changes') && q('#cfgDesc').value.includes('Draft-only'));
route('#/');
check('workspace warns about unpublished changes', has('Unpublished configuration changes') && has('v3'));
route('#/roles/role_backend/configuration');
check('draft edits survive navigation in prototype memory', q('#cfgDesc').value.includes('Draft-only') && backend.latestPublishedVersion === 3);
click('#saveDraft');
check('save draft confirmation shown', has('Save draft changes?'));
confirmYes();
check('saved draft remains unpublished', q('#cfgDesc').value.includes('Draft-only') && backend.latestPublishedVersion === 3);
click('#discardDraft');
check('discard draft confirmation shown', has('Discard draft changes?'));
confirmYes();
check('discard restores published config', q('#cfgDesc').value === originalDesc && !backend.draft);

// 9. Publish new immutable version; historical evaluation stays pinned
const publishedUpdate = 'Evidence-based published backend description update.';
setVal('#cfgDesc', publishedUpdate);
click('#publishVersion');
check('second publish also requires confirmation', has('Publish a new version?'));
confirmYes();
check('publish creates v4 snapshot', has('Configuration v4 was published') && backend.latestPublishedVersion === 4 && versionByNumber(backend, 4).config.jobDescription === publishedUpdate);
check('published v3 config snapshot is immutable', versionByNumber(backend, 3).config.jobDescription === originalDesc);
check('historical evaluation is not recalculated', window.PC_DATA.evaluations.find(e => e.id === 'EV-2026-00124').configVersion === 3);
route('#/roles/role_backend/evaluations/EV-2026-00124');
check('detail states version pin and no recalculation', has('v3') && has('not recalculated'));
route('#/roles/role_backend/configuration');

// 10. Config conflict and stale shared context
route('#/settings/prototype');
click('#simulateStaleConfig');
route('#/roles/role_backend/configuration');
check('config conflict is visible', has('Configuration conflict') && q('#publishVersion').hasAttribute('aria-disabled'));
click('#publishVersion');
check('conflicting publish is blocked', !has('Publish a new version?') && backend.latestPublishedVersion === 4);
click('#reloadLatestConfig');
check('config conflict can be cleared', !has('Configuration conflict'));
route('#/settings/prototype');
click('#simulateStaleRole');
route('#/');
check('role-switched-elsewhere banner is shown', has('Role switched elsewhere') && has('Refresh shared context'));
click('#refreshSharedContext');
check('shared context refresh clears banner', !has('Role switched elsewhere'));

// 11. No active role, pause/archive/restore, explicit reactivation
route('#/settings/prototype');
click('[data-confirm-open="clearActive"]');
check('clear active confirmation shown', has('Clear active role?'));
confirmYes();
check('no-active-role setup state shown', has('No active role selected') && has('Available roles'));
check('idle companion only in setup header', !!q('.page-header .companion[data-state="idle"]') && !q('table .companion'));
check('role-scoped nav disabled without active role', !!q('span[aria-disabled="true"]'));
click('[data-activate="role_backend"]');
confirmYes();
check('set-active from setup state works', has('Senior Backend Engineer') && has('Recent evaluations'));
click('#workspaceRoleActions');
click('[data-confirm-open="pause"]');
check('pause consequence is stated', has('Pause this role?') && has('clears the active assignment'));
confirmYes();
check('pause clears assignment with no auto-replacement', q('.role-switcher .name').textContent.includes('No active role') && !has('Active role</span>'));
route('#/roles/role_backend');
check('paused role offers reactivate and archive', has('Paused') && !!q('[data-confirm-open="reactivate"]') && !!q('[data-archive="role_backend"]'));
click('[data-archive="role_backend"]');
confirmYes();
check('paused role can be archived directly', has('Archived') && !!q('[data-confirm-open="restore"]'));
click('[data-confirm-open="restore"]');
check('restore confirmation states Draft target', has('Restore this role?') && has('Draft'));
confirmYes();
check('restore returns to Draft', has('Draft') && roleByTitle('Senior Backend Engineer').lifecycle === 'Draft');
click('[data-confirm-open="activateLifecycle"]');
confirmYes();
check('Draft can be activated without assignment', roleByTitle('Senior Backend Engineer').lifecycle === 'Active' && !roleByTitle('Senior Backend Engineer').active);
click('[data-activate="role_backend"]');
confirmYes();
check('explicit set-active completes lifecycle path', has('Senior Backend Engineer') && has('Recent evaluations'));

// 12. Simulated auth states
route('#/settings/prototype');
click('#simulateSignOut');
check('sign-out reaches sign-in page', has('Sign in to Paperclip') && has('Auth state: unauthenticated'));
check('decorative welcome', !!q('.auth-card .companion[data-state="welcome"][aria-hidden="true"]'));
submit('#signInForm');
check('simulated sign-in returns to workspace', has('Senior Backend Engineer') && has('Recent evaluations'));
check('no companion in active workspace', !q('.companion'));
route('#/settings/prototype');
click('#simulateAuthExpired');
check('expired session state shown', has('Auth state: expired') && has('session expired'));
check('expired session rests', !!q('.companion[data-state="pause"]'));
submit('#signInForm');
check('expired session can re-authenticate', has('Senior Backend Engineer') && has('Settings'));
route('#/settings/prototype');
click('#simulateAuthUnavailable');
check('unavailable auth state shown', has('Auth state: unavailable') && has('temporarily unavailable'));
check('technical interruption retains sign-in controls', !!q('.companion[data-state="interruption"]') && !!q('#simulateAuthRecover'));
submit('#signInForm');
check('unavailable auth cannot sign in', has('Auth state: unavailable'));
click('#simulateAuthRecover');
check('prototype auth recovery returns to workspace', has('Senior Backend Engineer') && has('Recent evaluations'));

// 13. Reset
route('#/settings/prototype');
click('[data-confirm-open="reset"]');
confirmYes();
route('#/');
check('reset restores seeded active role and versions', has('Senior Backend Engineer') && roleByTitle('Senior Backend Engineer').latestPublishedVersion === 3 && roleByTitle('Senior Backend Engineer').active);
check('reset is available on the API seam', typeof window.PCWebAPI.reset === 'function');
check('API seam reports the restored active role', window.PCWebAPI.activeRole().id === 'role_backend');
check('reset restores authenticated simulation', window.__pcAuthState === 'authenticated');

const failed = results.filter(r => !r.ok);
console.log(`Checks: ${results.length}, passed: ${results.length - failed.length}, failed: ${failed.length}`);
failed.forEach(r => console.log('FAIL: ' + r.name));
errors.forEach(e => console.log('ERROR: ' + e));
if (failed.length || errors.length) process.exitCode = 1;
