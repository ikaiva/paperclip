/**
 * Paperclip popup controller (redesigned).
 * Spec: extension-design/02_POPUP_UI_SPEC.md + 04_STATES_AND_COPY.md
 *
 * Division of responsibility:
 *   - api.js (window.PCExtAPI) owns ALL domain truth: auth, active role,
 *     configuration version, evaluation outcomes, idempotency.
 *   - content.js owns in-page surfaces (badges, trigger, audit modal).
 *   - popup.js owns presentation + orchestration only. It never invents a
 *     score, verdict, role, or configuration version.
 *
 * No local JD, no local API key, no legacy verdict vocabulary here.
 */
document.addEventListener('DOMContentLoaded', async () => {
  'use strict';
  // Idempotent init: guards against a manually dispatched + native event.
  if (window.__PC_POPUP_INITED) return;
  window.__PC_POPUP_INITED = true;

  const api = window.PCExtAPI;

  // Web workspace origin. Production origin is configured at build time;
  // this points at the isolated local website module during development.
  // Route helpers pass hash paths such as '#/roles'.
  const WEB_ORIGIN = 'http://127.0.0.1:4177/';

  // ------------------------------------------------------------------ refs
  const $ = (id) => document.getElementById(id);

  const el = {
    authChip: $('authChip'), authChipText: $('authChipText'),
    openWebHeader: $('openWebHeader'),
    toggleSettingsBtn: $('toggleSettingsBtn'), settingsPanel: $('settingsPanel'),
    closeSettingsBtn: $('closeSettingsBtn'), openWebSettings: $('openWebSettings'),
    settingsRefreshBtn: $('settingsRefreshBtn'), signOutBtn: $('signOutBtn'),
    triggerToggle: $('triggerToggle'), extVersion: $('extVersion'),

    stateBanner: $('stateBanner'), bannerIcon: $('bannerIcon'),
    bannerText: $('bannerText'), bannerAction: $('bannerAction'),
    bannerDismiss: $('bannerDismiss'),

    roleCard: $('roleCard'), roleStatus: $('roleStatus'),
    roleLoading: $('roleLoading'), roleLoaded: $('roleLoaded'),
    roleTitle: $('roleTitle'), roleConfig: $('roleConfig'),
    roleSynced: $('roleSynced'), roleEmpty: $('roleEmpty'),
    refreshRoleBtn: $('refreshRoleBtn'), manageRoleBtn: $('manageRoleBtn'),

    ctxPlatform: $('ctxPlatform'), ctxPage: $('ctxPage'), ctxReadiness: $('ctxReadiness'),

    primaryBtn: $('primaryBtn'), primaryLabel: $('primaryLabel'),
    primaryReason: $('primaryReason'),
    refreshBtn: $('refreshBtn'), openWebBtn: $('openWebBtn'),

    statusAlert: $('statusAlert'),

    resultsPanel: $('resultsPanel'), resultsCount: $('resultsCount'),
    resultsContext: $('resultsContext'), resultsList: $('resultsList'),

    footerMode: $('footerMode')
  };

  // ------------------------------------------------------- session state
  const view = {
    auth: 'Unavailable',           // Authenticated | Expired | Unauthenticated | Unavailable
    me: null,
    roleCtx: null,                 // { assignmentVersion, role, config, stale }
    syncedAt: null,
    page: {                        // from content-script PING
      known: false,
      platform: 'unknown',         // naukri | linkedin | unknown | unsupported
      isProfilePage: false,
      cardCount: 0,
      hasResume: false
    },
    inFlight: false,
    banner: null,                  // { kind, text, actionLabel, onAction, dismissible }
    actionBanner: null             // last action failure notice (lower priority)
  };

  // ------------------------------------------------------- copy (canonical)
  const COPY = {
    authExpired: 'Your session expired. Sign in again to continue.',
    authUnauthenticated: 'Sign in to Paperclip to evaluate candidates against your global active role.',
    authUnavailable: "Paperclip can't verify your sign-in right now. Try again.",
    roleNone: 'No active role is selected. Create or activate a role in the web app.',
    roleUnusable: "The active role can't be used for evaluation right now.",
    roleSwitched: 'Your active role changed elsewhere. Refresh shared context before evaluating.',
    configMissing: 'This role has no published configuration version. Publish a configuration in the web app before evaluating.',
    configConflict: 'The role configuration changed. Refresh shared context and try again.',
    platformUnsupported: "This page isn't supported for Paperclip evaluation.",
    platformUnknown: "Paperclip couldn't identify this page.",
    evalFailed: 'Evaluation failed. No score or verdict was fabricated.',
    auditFailed: 'Profile audit failed. No score or verdict was fabricated.',
    providerUnavailable: 'The evaluation service is unavailable right now. No score or verdict was fabricated.',
    rateLimited: 'Too many requests right now. Wait a moment and try again.',
    timeout: 'The evaluation took too long to complete. No score or verdict was fabricated.',
    dataIncomplete: "There isn't enough candidate information to run this evaluation.",
    dataIncompleteProfile: "There isn't enough profile information to run this audit.",
    refreshing: 'Refreshing shared context...',
    refreshFailed: "Couldn't refresh shared context.",
    duplicateInFlight: 'Evaluation is already in progress.',
    conflictStale: 'This request is out of date. Refresh shared context and try again.',
    loadingContext: 'Loading shared context...',
    noEvals: 'No evaluations until an active role is selected.',
    unsupportedPageResult: 'Open a supported Naukri or LinkedIn Recruiter page.',
    evalProcessing: (role, n) => `Evaluating against ${role} — v${n}...`,
    auditProcessing: (role, n) => `Running profile audit against ${role} — v${n}...`
  };

  const VERDICTS = ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence'];

  function verdictClass(v) {
    switch (v) {
      case 'Strong Match': return 'verdict-strong-match';
      case 'Match': return 'verdict-match';
      case 'Partial Match': return 'verdict-partial-match';
      case 'Not Recommended': return 'verdict-not-recommended';
      case 'Insufficient Evidence': return 'verdict-insufficient-evidence';
      default: return 'verdict-failed-status'; // never a verdict colour
    }
  }

  // ------------------------------------------------------------ helpers
  function showAlert(text, kind) {
    el.statusAlert.textContent = text;
    el.statusAlert.className = 'alert' + (kind ? ' alert-' + kind : '');
  }
  function hideAlert() { el.statusAlert.className = 'alert hidden'; }

  function setBanner(banner) {
    view.banner = banner;
    if (!banner) {
      el.stateBanner.className = 'state-banner hidden';
      return;
    }
    el.stateBanner.className = 'state-banner banner-' + (banner.kind || 'info');
    el.bannerText.textContent = banner.text;
    if (banner.actionLabel) {
      el.bannerAction.textContent = banner.actionLabel;
      el.bannerAction.classList.remove('hidden');
      el.bannerAction.onclick = banner.onAction || null;
    } else {
      el.bannerAction.classList.add('hidden');
      el.bannerAction.onclick = null;
    }
    el.bannerDismiss.classList.toggle('hidden', !banner.dismissible);
  }

  function openWeb(path) {
    const url = WEB_ORIGIN + (path || '');
    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
        chrome.tabs.create({ url });
        return;
      }
    } catch (_) { /* fall through to window.open */ }
    window.open(url, '_blank', 'noopener');
  }

  function fmtSynced(ts) {
    if (!ts) return '';
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 10) return 'Synced just now';
    if (s < 60) return `Synced ${s} sec ago`;
    const m = Math.round(s / 60);
    return `Synced ${m} min ago`;
  }

  // ------------------------------------------------------- state mapping
  function authChipClass(a) {
    if (a === 'Authenticated') return 'auth-chip auth-ok';
    if (a === 'Expired' || a === 'Unauthenticated') return 'auth-chip auth-warn';
    return 'auth-chip auth-bad';
  }

  function bannerForState() {
    // Priority: auth blockers -> role blockers -> config -> platform.
    switch (view.auth) {
      case 'Expired':
        return { kind: 'warn', text: COPY.authExpired, actionLabel: 'Sign in', onAction: signIn };
      case 'Unauthenticated':
        return { kind: 'warn', text: COPY.authUnauthenticated, actionLabel: 'Sign in', onAction: signIn };
      case 'Unavailable':
        return { kind: 'error', text: COPY.authUnavailable, actionLabel: 'Retry', onAction: reloadState };
    }
    const ctx = view.roleCtx;
    if (ctx && ctx.stale) {
      return { kind: 'warn', text: COPY.roleSwitched, actionLabel: 'Refresh shared context', onAction: refreshContext };
    }
    if (ctx && !ctx.role) {
      return { kind: 'warn', text: COPY.roleNone, actionLabel: 'Open web app', onAction: () => openWeb('') };
    }
    if (ctx && ctx.role && ctx.role.lifecycle !== 'Active') {
      return { kind: 'error', text: COPY.roleUnusable, actionLabel: 'Open web app', onAction: () => openWeb('#/roles') };
    }
    if (ctx && ctx.role && !ctx.config) {
      return { kind: 'warn', text: COPY.configMissing, actionLabel: 'Open web app', onAction: () => openWeb('#/roles') };
    }
    if (view.page.known && !pageSupported()) {
      return { kind: 'info', text: COPY.platformUnsupported, actionLabel: 'Open web app', onAction: () => openWeb(''), dismissible: true };
    }
    return null;
  }

  function pageSupported() {
    return view.page.platform === 'naukri' || view.page.platform === 'linkedin';
  }

  function readiness() {
    if (view.auth !== 'Authenticated') {
      return { text: 'Sign in required', cls: 'val-warn' };
    }
    if (!view.page.known) return { text: 'Unknown', cls: '' };
    if (!pageSupported()) return { text: 'Unsupported', cls: 'val-bad' };
    const ctx = view.roleCtx;
    if (!ctx || !ctx.role) return { text: 'Active role required', cls: 'val-warn' };
    if (ctx.stale || ctx.role.lifecycle !== 'Active' || !ctx.config) {
      return { text: 'Active role required', cls: 'val-warn' };
    }
    if (view.page.cardCount === 0 && !view.page.isProfilePage) {
      return { text: 'Incomplete data', cls: 'val-warn' };
    }
    return { text: 'Ready to evaluate', cls: 'val-ok' };
  }

  function primaryPlan() {
    // Returns { label, enabled, reason, kind: 'cards'|'audit'|null }
    const ctx = view.roleCtx;
    const supported = pageSupported();
    const isAudit = view.page.isProfilePage;
    const label = isAudit ? 'Run profile audit' : 'Evaluate visible candidates';

    if (view.auth !== 'Authenticated') {
      return { label, enabled: false, reason: COPY.authUnauthenticated, kind: null };
    }
    if (!view.page.known || !supported) {
      return {
        label,
        enabled: false,
        reason: view.page.known ? COPY.platformUnsupported : COPY.platformUnknown,
        kind: null
      };
    }
    if (!ctx || !ctx.role) {
      return { label, enabled: false, reason: COPY.roleNone, kind: null };
    }
    if (ctx.stale) {
      return { label, enabled: false, reason: COPY.roleSwitched, kind: null };
    }
    if (ctx.role.lifecycle !== 'Active') {
      return { label, enabled: false, reason: COPY.roleUnusable, kind: null };
    }
    if (!ctx.config) {
      return { label, enabled: false, reason: COPY.configMissing, kind: null };
    }
    if (!isAudit && view.page.cardCount === 0) {
      return { label, enabled: false, reason: COPY.dataIncomplete, kind: null };
    }
    if (view.inFlight) {
      return { label, enabled: false, reason: null, kind: isAudit ? 'audit' : 'cards' };
    }
    return { label, enabled: true, reason: null, kind: isAudit ? 'audit' : 'cards' };
  }

  // ------------------------------------------------------------ rendering
  function render() {
    // header / auth
    el.authChip.className = authChipClass(view.auth);
    el.authChipText.textContent =
      view.auth === 'Authenticated' ? 'Signed in' :
      view.auth === 'Expired' ? 'Expired' :
      view.auth === 'Unauthenticated' ? 'Sign in' : 'Unavailable';
    el.signOutBtn.classList.toggle('hidden', view.auth !== 'Authenticated');
    el.footerMode.textContent = api ? api.mode : 'n/a';

    // banner: state blockers win over action-error notices
    setBanner(bannerForState() || view.actionBanner);

    // role card (hidden entirely while auth is blocked — spec §10)
    el.roleCard.classList.toggle('hidden', view.auth !== 'Authenticated');
    const ctx = view.roleCtx;
    const loading = !ctx;
    el.roleLoading.classList.toggle('hidden', !loading);
    el.roleLoaded.classList.toggle('hidden', loading || !ctx.role);
    el.roleEmpty.classList.toggle('hidden', loading || !!ctx.role);

    el.roleCard.classList.toggle('role-stale', !!(ctx && ctx.stale));
    el.roleCard.classList.toggle('role-blocked', !!(ctx && ctx.role && ctx.role.lifecycle !== 'Active'));

    if (ctx && ctx.role) {
      el.roleTitle.textContent = ctx.role.title;
      const active = ctx.role.lifecycle === 'Active';
      el.roleStatus.textContent = ctx.role.lifecycle;
      el.roleStatus.className = 'role-chip' + (active ? '' : ' chip-bad');
      el.roleStatus.classList.remove('hidden');
      el.roleConfig.textContent = ctx.config
        ? `Configuration v${ctx.config.version}`
        : 'Configuration unavailable.';
      el.roleSynced.textContent = fmtSynced(view.syncedAt);
    } else if (ctx) {
      el.roleStatus.classList.add('hidden');
    }

    // context strip
    const p = view.page;
    if (!view.page.known) {
      el.ctxPlatform.textContent = 'Unknown';
      el.ctxPage.textContent = 'Unknown';
      el.ctxPlatform.className = 'ctx-val';
    } else if (p.platform === 'naukri') {
      el.ctxPlatform.textContent = 'Naukri — supported';
      el.ctxPlatform.className = 'ctx-val val-ok';
    } else if (p.platform === 'linkedin') {
      el.ctxPlatform.textContent = 'LinkedIn Recruiter — supported';
      el.ctxPlatform.className = 'ctx-val val-ok';
    } else {
      el.ctxPlatform.textContent = 'Unsupported page';
      el.ctxPlatform.className = 'ctx-val val-bad';
    }

    if (!view.page.known) {
      el.ctxPage.textContent = 'Unknown';
    } else if (p.isProfilePage) {
      el.ctxPage.textContent = 'Profile detected';
    } else if (p.cardCount > 0) {
      el.ctxPage.textContent = 'Candidate cards detected';
    } else {
      el.ctxPage.textContent = 'No supported candidate context';
    }

    const r = readiness();
    el.ctxReadiness.textContent = r.text;
    el.ctxReadiness.className = 'ctx-val ' + r.cls;

    // primary action
    const plan = primaryPlan();
    el.primaryLabel.textContent = view.inFlight
      ? (plan.kind === 'audit' ? 'Running audit...' : 'Evaluating...')
      : plan.label;
    el.primaryBtn.disabled = !plan.enabled || view.inFlight;
    if (plan.reason) {
      el.primaryReason.textContent = plan.reason;
      el.primaryReason.className = 'reason' +
        (plan.reason === COPY.roleUnusable || plan.reason === COPY.platformUnsupported ? ' reason-bad' : '');
      el.primaryReason.classList.remove('hidden');
    } else {
      el.primaryReason.classList.add('hidden');
    }
  }

  // ------------------------------------------------------ data acquisition
  async function reloadState() {
    if (!api) {
      showAlert('Paperclip could not initialise.', 'error');
      return;
    }
    try {
      view.me = await api.me();
      view.auth = 'Authenticated';
    } catch (err) {
      if (err && err.code === 'auth.expired') view.auth = 'Expired';
      else if (err && err.code === 'auth.unauthenticated') view.auth = 'Unauthenticated';
      else view.auth = 'Unavailable';
      view.me = null;
    }

    try {
      view.roleCtx = await api.activeRole();
      view.syncedAt = Date.now();
    } catch (err) {
      view.roleCtx = null;
      if (view.auth === 'Authenticated' && err && err.code === 'auth.unavailable') {
        view.auth = 'Unavailable';
      }
    }

    await loadPageContext();
    render();
    if (view.auth === 'Authenticated' && !view.roleCtx) {
      showAlert('Paperclip could not load your active role.', 'warn');
    }
  }

  async function loadPageContext() {
    try {
      if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return;
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || tab.id == null) return;
      const res = await chrome.tabs.sendMessage(tab.id, { action: 'PING' });
      if (res) {
        view.page = {
          known: true,
          platform: res.platform || 'unsupported',
          isProfilePage: !!res.isProfilePage,
          cardCount: typeof res.cardCount === 'number' ? res.cardCount : 0,
          hasResume: !!res.hasResume
        };
      }
    } catch (_) {
      // No content script on this page (e.g. opened as a plain window).
      view.page = { known: false, platform: 'unknown', isProfilePage: false, cardCount: 0, hasResume: false };
    }
  }

  async function refreshContext() {
    if (!api) return;
    view.actionBanner = null;
    setBanner({ kind: 'info', text: COPY.refreshing });
    try {
      view.roleCtx = await api.refreshContext();
      view.syncedAt = Date.now();
      await loadPageContext();
      render();
      showAlert('Shared context refreshed.', 'success');
      window.setTimeout(hideAlert, 2500);
    } catch (err) {
      render();
      setBanner({ kind: 'error', text: COPY.refreshFailed, actionLabel: 'Retry', onAction: refreshContext });
    }
  }

  async function signIn() {
    // Sign-in mechanics are owned by the backend [Open decision D2].
    // In mock mode this restores a simulated session for design validation.
    if (!api) return;
    api.__test.setAuth('Authenticated');
    await reloadState();
    showAlert('Signed in.', 'success');
    window.setTimeout(hideAlert, 2000);
  }

  async function signOut() {
    if (!api) return;
    api.__test.setAuth('Unauthenticated');
    view.resultsPanel.classList.add('hidden');
    await reloadState();
  }

  // -------------------------------------------------------- action errors
  function bannerForCode(code) {
    switch (code) {
      case 'auth.expired': return { kind: 'warn', text: COPY.authExpired, actionLabel: 'Sign in', onAction: signIn };
      case 'auth.unauthenticated': return { kind: 'warn', text: COPY.authUnauthenticated, actionLabel: 'Sign in', onAction: signIn };
      case 'auth.unavailable': return { kind: 'error', text: COPY.authUnavailable, actionLabel: 'Retry', onAction: reloadState };
      case 'role.none': return { kind: 'warn', text: COPY.roleNone, actionLabel: 'Open web app', onAction: () => openWeb('') };
      case 'role.switched': return { kind: 'warn', text: COPY.roleSwitched, actionLabel: 'Refresh shared context', onAction: refreshContext };
      case 'role.unusable': return { kind: 'error', text: COPY.roleUnusable, actionLabel: 'Open web app', onAction: () => openWeb('#/roles') };
      case 'config.missing': return { kind: 'warn', text: COPY.configMissing, actionLabel: 'Open web app', onAction: () => openWeb('#/roles') };
      case 'config.conflict': return { kind: 'warn', text: COPY.configConflict, actionLabel: 'Refresh shared context', onAction: refreshContext };
      case 'provider.unavailable': return { kind: 'error', text: COPY.providerUnavailable, actionLabel: 'Retry', onAction: runPrimary };
      case 'provider.ratelimited': return { kind: 'warn', text: COPY.rateLimited, actionLabel: 'Retry', onAction: runPrimary };
      case 'provider.timeout': return { kind: 'error', text: COPY.timeout, actionLabel: 'Retry', onAction: runPrimary };
      case 'eval.failed': return { kind: 'error', text: COPY.evalFailed, actionLabel: 'Retry', onAction: runPrimary };
      case 'evaluation.invalid_payload': return { kind: 'error', text: COPY.dataIncomplete, actionLabel: null };
      default: return null;
    }
  }

  // ------------------------------------------------------------- results
  function renderCardResults(summary) {
    const ctx = view.roleCtx;
    const roleTitle = ctx && ctx.role ? ctx.role.title : '—';
    const version = summary.configVersion || (ctx && ctx.config ? ctx.config.version : '?');
    const rows = Array.isArray(summary.results) && summary.results.length
      ? summary.results
      : null;

    // counts may be supplied by the content script; otherwise derive from rows.
    let counts = summary.counts || null;
    if (!counts && rows) {
      counts = { strong: 0, match: 0, partial: 0, notrec: 0, insufficient: 0, failed: 0 };
      rows.forEach((r) => {
        if (r.status === 'Failed') { counts.failed += 1; return; }
        if (r.verdict === 'Strong Match') counts.strong += 1;
        else if (r.verdict === 'Match') counts.match += 1;
        else if (r.verdict === 'Partial Match') counts.partial += 1;
        else if (r.verdict === 'Not Recommended') counts.notrec += 1;
        else counts.insufficient += 1;
      });
    }
    counts = counts || {};
    const failed = counts.failed || 0;
    const evaluated = summary.total != null
      ? summary.total
      : (rows ? rows.length : Object.keys(counts).reduce((n, k) => n + (counts[k] || 0), 0));

    el.resultsCount.textContent = failed > 0
      ? `${evaluated - failed} evaluated · ${failed} failed`
      : `${evaluated} evaluated`;
    el.resultsContext.textContent = `Against ${roleTitle} — v${version}`;
    el.resultsList.innerHTML = '';

    if (rows) {
      rows.forEach((r, i) => {
        el.resultsList.appendChild(resultRow(r, i, version));
      });
    } else {
      // Fallback: verdict breakdown rows when per-candidate rows are unavailable.
      const breakdown = [
        ['Strong Match', counts.strong],
        ['Match', counts.match],
        ['Partial Match', counts.partial],
        ['Not Recommended', counts.notrec],
        ['Insufficient Evidence', counts.insufficient],
        ['Failed (status)', counts.failed]
      ].filter(([, n]) => n > 0);
      breakdown.forEach(([label, n]) => {
        const li = document.createElement('li');
        const row = document.createElement('div');
        row.className = 'result-row';
        const isFailed = label === 'Failed (status)';
        row.innerHTML =
          `<span class="verdict-chip ${isFailed ? 'verdict-failed-status' : verdictClass(label)}">${label}</span>` +
          `<span class="result-label">${n} evaluation${n === 1 ? '' : 's'}</span>`;
        li.appendChild(row);
        el.resultsList.appendChild(li);
      });
    }

    el.resultsPanel.classList.remove('hidden');
  }

  function resultRow(r, i, version) {
    const li = document.createElement('li');
    const failed = r.status === 'Failed';
    const verdict = failed ? 'Failed (status)' : (VERDICTS.indexOf(r.verdict) !== -1 ? r.verdict : 'Insufficient Evidence');
    const score = failed || r.score == null ? '—' : String(r.score);
    const conf = r.confidence || 'Unknown';

    const row = document.createElement('div');
    row.className = 'result-row';

    const label = document.createElement('span');
    label.className = 'result-label';
    label.textContent = `Candidate ${i + 1}`;

    const chip = document.createElement('span');
    chip.className = 'verdict-chip ' + verdictClass(failed ? null : verdict);
    chip.textContent = verdict;

    const scoreEl = document.createElement('span');
    scoreEl.className = 'result-score' + (score === '—' ? ' score-none' : '');
    scoreEl.textContent = score;
    scoreEl.setAttribute('aria-label', score === '—' ? 'No score' : `Score ${score}`);

    const confEl = document.createElement('span');
    confEl.className = 'result-conf';
    confEl.textContent = conf;
    confEl.title = 'Confidence scale [Proposal]';

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'result-detail-toggle';
    toggle.textContent = 'View details';
    toggle.setAttribute('aria-expanded', 'false');

    const detail = document.createElement('div');
    detail.className = 'result-detail hidden';
    detail.innerHTML =
      `<p><strong>Verdict:</strong> ${verdict}${failed ? '' : ` · <strong>Score:</strong> ${score}`}</p>` +
      `<p><strong>Confidence:</strong> ${conf} <span class="prop-tag">[Proposal]</span></p>` +
      `<p><strong>Configuration:</strong> v${version} · This result was not recalculated.</p>` +
      (failed
        ? `<p><strong>Status:</strong> Failed (status) — No score or verdict was fabricated.</p>`
        : `<p><strong>Evidence:</strong> ${r.reason || 'See full assessment in the web workspace.'}</p>`);

    toggle.addEventListener('click', () => {
      const open = detail.classList.toggle('hidden') === false;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Hide details' : 'View details';
    });

    row.appendChild(label);
    row.appendChild(chip);
    row.appendChild(scoreEl);
    row.appendChild(confEl);
    row.appendChild(toggle);
    li.appendChild(row);
    li.appendChild(detail);
    return li;
  }

  function renderAuditSummary(audit) {
    const ctx = view.roleCtx;
    const roleTitle = ctx && ctx.role ? ctx.role.title : '—';
    el.resultsCount.textContent = 'Profile audit';
    el.resultsContext.textContent = `Against ${roleTitle} — v${audit.configVersion}`;
    el.resultsList.innerHTML = '';

    const failed = audit.status === 'Failed';
    el.resultsList.appendChild(resultRow(
      Object.assign({}, audit, { status: failed ? 'Failed' : 'Completed' }),
      0,
      audit.configVersion
    ));
    el.resultsPanel.classList.remove('hidden');
  }

  // ----------------------------------------------------------- run actions
  async function sendToTab(message) {
    if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.tabs.query) return null;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || tab.id == null) return null;
    return chrome.tabs.sendMessage(tab.id, message);
  }

  async function runPrimary() {
    const plan = primaryPlan();
    if (!plan.enabled || !plan.kind || view.inFlight) return;

    view.inFlight = true;
    view.actionBanner = null;
    setBanner(null);
    render();

    if (plan.kind === 'cards') {
      showAlert(COPY.evalProcessing(
        view.roleCtx.role.title,
        view.roleCtx.config.version
      ), '');
    } else {
      showAlert(COPY.auditProcessing(
        view.roleCtx.role.title,
        view.roleCtx.config.version
      ), '');
    }

    try {
      let res = null;
      try {
        res = await sendToTab(plan.kind === 'cards'
          ? { action: 'EVALUATE_CARDS' }
          : { action: 'RUN_PROFILE_AUDIT', platform: 'auto' });
      } catch (_) {
        res = null;
      }

      // Fallback: drive the seam directly when no content script answered.
      if (!res) {
        res = plan.kind === 'cards'
          ? await directCardEvaluation()
          : await directProfileAudit();
      }

      view.inFlight = false;

      if (!res || res.ok === false) {
        const code = res && res.code ? res.code : 'eval.failed';
        handleActionFailure(code, plan.kind);
        return;
      }

      if (plan.kind === 'cards') {
        const summary = res.summary || res;
        if (summary.status === 'Failed') {
          renderCardResults(Object.assign({}, summary, {
            counts: Object.assign({}, summary.counts, { failed: summary.total || 1 }),
            results: []
          }));
          showAlert(COPY.evalFailed, 'error');
          view.actionBanner = bannerForCode('eval.failed');
          render();
          return;
        }
        renderCardResults(summary);
        const failed = (summary.counts && summary.counts.failed) || 0;
        showAlert(
          failed > 0 ? COPY.evalFailed : 'Evaluation complete.',
          failed > 0 ? 'error' : 'success'
        );
        if (failed > 0) view.actionBanner = bannerForCode('eval.failed');
      } else {
        showAlert('Profile audit complete.', 'success');
        if (res.audit) renderAuditSummary(res.audit);
      }
    } catch (err) {
      view.inFlight = false;
      handleActionFailure(err && err.code ? err.code : 'eval.failed', plan.kind);
    } finally {
      view.inFlight = false;
      render();
    }
  }

  async function directCardEvaluation() {
    const ctx = view.roleCtx;
    const idem = 'pc_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    try {
      const out = await api.evaluateCards({
        idempotencyKey: idem,
        platform: view.page.platform,
        cardCount: view.page.cardCount
      });
      return { ok: true, summary: out };
    } catch (err) {
      return { ok: false, code: err && err.code ? err.code : 'eval.failed' };
    }
  }

  async function directProfileAudit() {
    const idem = 'pc_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    try {
      const out = await api.profileAudit({
        idempotencyKey: idem,
        platform: view.page.platform,
        hasAttachedCv: view.page.hasResume
      });
      return { ok: true, audit: out };
    } catch (err) {
      return { ok: false, code: err && err.code ? err.code : 'eval.failed' };
    }
  }

  function handleActionFailure(code, kind) {
    const audit = kind === 'audit';
    if (code === 'eval.failed') {
      showAlert(audit ? COPY.auditFailed : COPY.evalFailed, 'error');
    } else if (code === 'provider.unavailable') {
      showAlert(COPY.providerUnavailable, 'error');
    } else if (code === 'role.switched') {
      showAlert(COPY.conflictStale, 'warn');
    } else {
      showAlert(COPY.dataIncomplete, 'warn');
    }
    view.actionBanner = bannerForCode(code) || { kind: 'error', text: COPY.evalFailed, actionLabel: 'Retry', onAction: runPrimary };
    render();
    // Page context may have changed underneath us; re-read it (banner preserved).
    loadPageContext().then(render);
  }

  // ------------------------------------------------------------- wiring
  el.authChip.addEventListener('click', () => {
    if (view.auth === 'Authenticated') return;
    signIn();
  });
  el.openWebHeader.addEventListener('click', () => openWeb(''));
  el.openWebBtn.addEventListener('click', () => openWeb(''));
  el.openWebSettings.addEventListener('click', () => openWeb('#/settings'));
  el.manageRoleBtn.addEventListener('click', () => openWeb('#/roles'));
  el.refreshBtn.addEventListener('click', refreshContext);
  el.refreshRoleBtn.addEventListener('click', refreshContext);
  el.settingsRefreshBtn.addEventListener('click', refreshContext);
  el.primaryBtn.addEventListener('click', runPrimary);
  el.signOutBtn.addEventListener('click', signOut);
  el.bannerDismiss.addEventListener('click', () => setBanner(null));

  el.toggleSettingsBtn.addEventListener('click', () => {
    const isOpen = !el.settingsPanel.classList.toggle('hidden'); // true = now open
    el.toggleSettingsBtn.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) el.closeSettingsBtn.focus();
  });
  el.closeSettingsBtn.addEventListener('click', () => {
    el.settingsPanel.classList.add('hidden');
    el.toggleSettingsBtn.setAttribute('aria-expanded', 'false');
    el.toggleSettingsBtn.focus();
  });

  // Local UI preference [Proposal]: show/hide the in-page trigger.
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['pc_showTrigger'], (res) => {
        if (res && typeof res.pc_showTrigger === 'boolean') {
          el.triggerToggle.checked = res.pc_showTrigger;
        }
      });
      el.triggerToggle.addEventListener('change', () => {
        chrome.storage.local.set({ pc_showTrigger: el.triggerToggle.checked });
        sendToTab({ action: 'SET_TRIGGER_VISIBLE', visible: el.triggerToggle.checked }).catch(() => {});
      });
    }
  } catch (_) { /* storage unavailable (design harness) */ }

  // Extension version (read-only).
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest) {
      el.extVersion.textContent = 'v' + chrome.runtime.getManifest().version;
    }
  } catch (_) { /* keep static fallback */ }

  // ------------------------------------------------------------- startup
  if (!api) {
    showAlert('Paperclip could not initialise.', 'error');
    render();
    return;
  }
  showAlert(COPY.loadingContext, '');
  await reloadState();
  hideAlert();
  render();

  // TEST SEAM — regression harness only. The production UI never calls this.
  window.__PC_POPUP_TEST__ = {
    view,
    COPY,
    reloadState,
    refreshContext,
    signIn,
    signOut,
    runPrimary,
    render
  };
});
