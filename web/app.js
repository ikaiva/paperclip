(function () {
  const api = window.PCWebAPI;
  const data = api.data;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const fmtDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  const fmtDay = (iso) => iso ? new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'short', day: '2-digit' }) : '—';
  const byId = (id) => api.byId(id);
  const activeRole = () => api.activeRole();
  const evalsForRole = (roleId) => data.evaluations
    .filter(e => e.roleId === roleId)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const latestVersion = (r) => (r.versions || []).find(v => v.version === r.latestPublishedVersion) || null;
  const publishedConfig = (r) => api.publishedConfig(r);
  const editorConfig = (r) => (r.draft && r.draft.payload) ? r.draft.payload : publishedConfig(r);
  const isAssignmentEligible = (r) => api.isAssignmentEligible(r);
  const isEvaluationReady = (r) => isAssignmentEligible(r) && r.latestPublishedVersion > 0;

  const SUPPRESSION_MIN = api.SUPPRESSION_MIN; // Proposal from architecture/OPEN_DECISIONS_AND_ASSUMPTIONS.md.
  const VERDICTS = ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence'];

  const verdictDot = (e) => {
    if (e.status === 'Failed') return 'failed';
    const k = (e.verdict || '').toLowerCase();
    if (k.includes('strong') || k === 'match') return 'strong';
    if (k.includes('partial')) return 'partial';
    if (k.includes('not recommended')) return 'notrec';
    if (k.includes('insufficient')) return 'insufficient';
    return 'unknown';
  };
  const verdictLabel = (e) => (e.status === 'Completed' && e.verdict) ? e.verdict : '—';
  const scoreLabel = (e) => (e.status === 'Completed' && e.score !== null && e.score !== undefined) ? e.score : '—';
  const confidenceLabel = (e) => (e.status === 'Completed' && e.confidence) ? e.confidence : '—';

  function escapeHtml(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function navigate(hash) { location.hash = hash; }

  function parseRoute() {
    const h = location.hash.replace(/^#/, '') || '/';
    const parts = h.split('/').filter(Boolean);
    if (h === '/' || h === '') return { name: 'workspace', params: {} };
    if (parts[0] === 'sign-in') return { name: 'signIn', params: {} };
    if (parts[0] === 'roles' && parts.length === 1) return { name: 'roles', params: {} };
    if (parts[0] === 'roles' && parts[1] === 'new') return { name: 'roleNew', params: {} };
    if (parts[0] === 'roles' && parts[2] === 'configuration') return { name: 'config', params: { roleId: parts[1] } };
    if (parts[0] === 'roles' && parts[2] === 'evaluations' && parts[3]) {
      return { name: 'evalDetail', params: { roleId: parts[1], evalId: parts[3] } };
    }
    if (parts[0] === 'roles' && parts[2] === 'evaluations') return { name: 'evaluations', params: { roleId: parts[1] } };
    if (parts[0] === 'roles' && parts[2] === 'intelligence') return { name: 'intelligence', params: { roleId: parts[1] } };
    if (parts[0] === 'roles' && parts[1]) return { name: 'roleDetail', params: { roleId: parts[1] } };
    if (parts[0] === 'settings') return { name: 'settings', params: { tab: parts[1] || 'account' } };
    return { name: 'workspace', params: {} };
  }

  function setActiveRole(roleId) { return api.setActiveRole(roleId); }
  function clearActiveRole() { return api.clearActiveRole(); }

  function shell(content, routeName) {
    const ar = activeRole();
    const roleLabel = ar ? ar.title : 'No active role';
    const roleMeta = ar
      ? `${ar.latestPublishedVersion ? 'v' + ar.latestPublishedVersion : 'No published config'} • ${ar.lifecycle}`
      : 'Create or set a role as active';
    const nav = (id, label, href, disabled) => {
      const cls = `nav-item ${routeName === id ? 'active' : ''} ${disabled ? 'muted' : ''}`;
      return disabled
        ? `<span class="${cls}" aria-disabled="true">${label}</span>`
        : `<a class="${cls}" href="${href}">${label}</a>`;
    };
    const arHref = (suffix) => ar ? `#/roles/${ar.id}${suffix}` : '#/roles';
    const user = data.users[0] || { name: 'Recruiter', org: 'Organisation' };
    const initials = user.name.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();
    return `
    <div class="app">
      <header class="topbar">
        <div class="brand">
          <img class="mark" src="assets/logomark-current.svg" alt="Paperclip" />
          <img class="word" src="assets/wordmark-dark.svg" alt="Paperclip" />
        </div>
        <div class="topbar-center">
          <button class="role-switcher" id="openRoleSwitcher" aria-haspopup="dialog" aria-label="Switch active role">
            <span class="label">Active role</span>
            <span class="name">${escapeHtml(roleLabel)}</span>
            <span class="muted small">${escapeHtml(roleMeta)}</span>
          </button>
        </div>
        <div class="topbar-right">
          <span class="small muted">${escapeHtml(user.org)} · demo auth: ${escapeHtml(window.__pcAuthState || 'authenticated')}</span>
          <div class="avatar" title="${escapeHtml(user.name)}">${escapeHtml(initials)}</div>
        </div>
      </header>
      <div class="shell">
        <nav class="sidenav" aria-label="Primary">
          ${nav('workspace', 'Workspace', '#/')}
          ${nav('evaluations', 'Evaluations', arHref('/evaluations'), !ar)}
          ${nav('intelligence', 'Intelligence', arHref('/intelligence'), !ar)}
          ${nav('config', 'Configuration', arHref('/configuration'), !ar)}
          <div class="nav-sep"></div>
          ${nav('roles', 'Roles', '#/roles')}
          ${nav('settings', 'Settings', '#/settings/account')}
          <div style="margin-top:auto;padding:12px 8px" class="small muted">Demo module. Mock API, simulated data.</div>
        </nav>
        <main class="main" id="main">${content}</main>
      </div>
    </div>
    <div id="modalRoot"></div>`;
  }

  function banner(kind, title, body, actionHtml) {
    return `<div class="banner ${kind || ''}">
      <div><strong>${escapeHtml(title)}</strong><div class="small" style="margin-top:4px">${escapeHtml(body)}</div></div>
      ${actionHtml ? `<div>${actionHtml}</div>` : ''}
    </div>`;
  }

  // Only fixed visual inputs can reach the decorative background.
  function companion(state = 'idle', size = 24) {
    const frame = ['idle', 'welcome', 'listening', 'pause', 'help', 'interruption', 'completion', 'mono', 'icon'].indexOf(state);
    if (frame < 0) return '';
    if (![16, 24, 32, 48].includes(size)) return '';
    return `<span class="companion" aria-hidden="true" data-state="${state}"
      style="width:${size}px;height:${size}px;background-position-x:${frame * 10}%"></span>`;
  }

  function renderSignIn() {
    const state = window.__pcAuthState || 'unauthenticated';
    const message = state === 'expired'
      ? 'Your session expired. Sign in again to return to your workspace.'
      : state === 'unavailable'
        ? 'Sign-in is temporarily unavailable. No production identity service is connected in this prototype.'
        : 'Sign in to reach the active role workspace. This module simulates authentication only.';
    const kind = state === 'unavailable' ? 'error' : state === 'expired' ? 'warn' : 'info';
    return `
      <div class="auth-wrap">
        <div class="auth-card card card-pad">
          <div class="brand" style="margin-bottom:18px">
            <img class="mark" src="assets/logomark-current.svg" alt="Paperclip" />
            <img class="word" src="assets/wordmark-dark.svg" alt="Paperclip" />
            ${companion(state === 'unavailable' ? 'interruption' : state === 'expired' ? 'pause' : 'welcome', 32)}
          </div>
          <h1 class="page-title">Sign in to Paperclip</h1>
          ${banner(kind, `Auth state: ${state}`, message)}
          <form id="signInForm">
            <div class="field"><label for="signInEmail">Work email (simulated)</label><input id="signInEmail" value="asha@northstar.example" /></div>
            <div class="header-actions">
              <button class="btn primary" type="submit" ${state === 'unavailable' ? 'aria-disabled="true"' : ''}>Sign in (simulated)</button>
              <button class="btn" id="simulateAuthUnavailable" type="button">Simulate unavailable</button>
              <button class="btn" id="simulateAuthRecover" type="button">Return to prototype</button>
            </div>
          </form>
          <div class="divider"></div>
          <p class="small muted">No credentials are sent anywhere. Managed IdP behaviour is a real implementation concern.</p>
        </div>
      </div>
      <div id="modalRoot"></div>`;
  }

  function verdictCounts(evals) {
    const counts = { total: evals.length, strong: 0, match: 0, partial: 0, notrec: 0, insufficient: 0, failed: 0 };
    evals.forEach(e => {
      if (e.status === 'Failed') { counts.failed++; return; }
      const v = (e.verdict || '').toLowerCase();
      if (v.includes('strong')) counts.strong++;
      else if (v === 'match') counts.match++;
      else if (v.includes('partial')) counts.partial++;
      else if (v.includes('not recommended')) counts.notrec++;
      else if (v.includes('insufficient')) counts.insufficient++;
    });
    return counts;
  }

  function gapHighlights(evals) {
    const gaps = {};
    evals.filter(e => e.status === 'Completed').forEach(e => (e.mandatory || []).forEach(m => {
      if (m.evidence === 'Missing evidence' || m.result === 'Missing evidence') {
        gaps[m.req] = (gaps[m.req] || 0) + 1;
      }
    }));
    return Object.keys(gaps).sort((a, b) => gaps[b] - gaps[a]).slice(0, 2).map(req => ({ req, count: gaps[req] }));
  }

  function confidenceCounts(evals) {
    const out = {};
    evals.filter(e => e.status === 'Completed').forEach(e => {
      const k = e.confidence || 'Unknown';
      out[k] = (out[k] || 0) + 1;
    });
    return out;
  }

  function renderWorkspace() {
    const ar = activeRole();
    if (!ar) return renderNoActiveRole();
    const version = ar.latestPublishedVersion;
    const evals = version > 0 ? evalsForRole(ar.id).filter(e => e.configVersion === version) : [];
    const completed = evals.filter(e => e.status === 'Completed');
    const counts = verdictCounts(evals);
    const considered = counts.strong + counts.match;
    const needsReview = counts.partial + counts.insufficient + counts.failed;
    const gaps = gapHighlights(evals);
    const unknownNotice = completed.filter(e => e.notice && e.notice.result === 'Unknown').length;
    const recent = evals.slice(0, 5);
    const noEvals = evals.length === 0;
    const cfg = publishedConfig(ar);

    // Evidence coverage across completed evaluations in this version.
    const evidence = { total: 0, supported: 0, partial: 0, missing: 0, contradicted: 0 };
    completed.forEach(e => (e.mandatory || []).forEach(m => {
      evidence.total++;
      const ev = String(m.evidence || '').toLowerCase();
      if (ev.indexOf('contradicted') !== -1) evidence.contradicted++;
      else if (ev.indexOf('partially') === 0) evidence.partial++;
      else if (ev.indexOf('supported') === 0) evidence.supported++;
      else evidence.missing++;
    }));

    const verdictSegs = [
      { label: 'Strong Match', n: counts.strong, cls: 'strong' },
      { label: 'Match', n: counts.match, cls: 'match' },
      { label: 'Partial Match', n: counts.partial, cls: 'partial' },
      { label: 'Not Recommended', n: counts.notrec, cls: 'notrec' },
      { label: 'Insufficient Evidence', n: counts.insufficient, cls: 'insufficient' },
      { label: 'Failed (status)', n: counts.failed, cls: 'failed' }
    ].filter(s => s.n > 0);
    const verdictBar = verdictSegs.map(s =>
      `<span class="bar-seg ${s.cls}" style="width:${(s.n / evals.length * 100).toFixed(2)}%" title="${escapeHtml(s.label)}: ${s.n}"></span>`).join('');
    const verdictLegend = verdictSegs.map(s =>
      `<span class="legend-item"><i class="swatch ${s.cls}"></i>${escapeHtml(s.label)} <b>${s.n}</b></span>`).join('');
    const verdictAria = verdictSegs.map(s => `${s.label} ${s.n}`).join(', ');

    const covSegs = [
      { label: 'Supported', n: evidence.supported, cls: 'supported' },
      { label: 'Partially supported', n: evidence.partial, cls: 'partial' },
      { label: 'Missing evidence', n: evidence.missing, cls: 'missing' },
      { label: 'Contradicted', n: evidence.contradicted, cls: 'contradicted' }
    ].filter(s => s.n > 0);
    const coverageBar = covSegs.map(s =>
      `<span class="bar-seg ${s.cls}" style="width:${(s.n / evidence.total * 100).toFixed(2)}%" title="${escapeHtml(s.label)}: ${s.n}"></span>`).join('');
    const coverageLegend = covSegs.map(s =>
      `<span class="legend-item"><i class="swatch ${s.cls}"></i>${escapeHtml(s.label)} <b>${s.n}</b></span>`).join('');
    const coverageAria = covSegs.map(s => `${s.label} ${s.n}`).join(', ');

    const milestones = [
      { done: true, text: 'Role active · shared with the extension' },
      version > 0
        ? { done: true, text: `Configuration v${version} published · ${fmtDay(latestVersion(ar)?.publishedAt)}` }
        : { done: false, text: 'Configuration not published' },
      evals.length > 0
        ? { done: true, text: `${evals.length} evaluation${evals.length === 1 ? '' : 's'} recorded` }
        : { done: false, text: '0 evaluations recorded' }
    ];
    if (evals.length > 0) {
      milestones.push(counts.failed === 0
        ? { done: true, text: '0 failed evaluations' }
        : { done: false, text: `${counts.failed} failed evaluation${counts.failed === 1 ? '' : 's'} · no score or verdict` });
    }

    const banners = [];
    if (window.__pcStaleRole) {
      banners.push(banner('warn', 'Role switched elsewhere', 'The shared active-role assignment changed in another environment. Refresh to view the current role; the website does not switch silently.',
        '<button class="btn" id="refreshSharedContext">Refresh shared context</button>'));
    }
    if (version === 0) {
      banners.push(banner('warn', 'No published configuration', 'This role can be set as active, but evaluations cannot run until a configuration version is published.',
        `<a class="btn" href="#/roles/${ar.id}/configuration">Go to configuration</a>`));
    }
    if (noEvals && version > 0) {
      banners.push(banner('info', 'No evaluations yet', 'Run evaluations from the Paperclip extension while this role is active. Results appear here when the API is connected.'));
    } else if (ar.draft) {
      banners.push(banner('warn', 'Unpublished configuration changes', `Future evaluations will use the latest published version (v${version}) until a new version is published.`,
        `<a class="btn" href="#/roles/${ar.id}/configuration">Review changes</a>`));
    }

    return `
      <div class="page-header">
        <div>
          <div class="small muted" style="margin-bottom:6px">Active role workspace</div>
          <h1 class="page-title">${escapeHtml(ar.title)}</h1>
          <p class="page-sub">${escapeHtml(ar.location || 'Location not set')} · ${escapeHtml(ar.employmentType || 'Type not set')} ·
            <span class="chip active">Active role</span>
            ${version ? `<span class="chip">Config v${version}</span><span class="chip neutral">Published ${fmtDay(latestVersion(ar)?.publishedAt)}</span>` : '<span class="chip paused">No published config</span>'}
          </p>
        </div>
        <div class="header-actions">
          <a class="btn primary" href="#/roles/${ar.id}/evaluations">View evaluations</a>
          <a class="btn" href="#/roles/${ar.id}/configuration">Edit configuration</a>
          <button class="btn" id="workspaceRoleActions">Role actions</button>
        </div>
      </div>
      ${banners.join('')}
      <section class="truth-hero" aria-label="Review state">
        <div class="truth-main">
          <div class="eyebrow">${version ? `Configuration v${version} · published ${fmtDay(latestVersion(ar)?.publishedAt)}` : 'No published configuration'}</div>
          <div class="truth-figures">
            <div class="figure">
              <div class="figure-value">${evals.length}</div>
              <div class="figure-label">evaluation${evals.length === 1 ? '' : 's'} recorded · v${version || '—'}</div>
            </div>
            <div class="figure">
              <div class="figure-value">${evidence.total ? `${evidence.supported} / ${evidence.total}` : '—'}</div>
              <div class="figure-label">mandatory checks with supporting evidence</div>
            </div>
          </div>
          <div class="bar-block">
            <div class="bar-title">Verdict distribution <span>whole = ${evals.length} evaluation${evals.length === 1 ? '' : 's'}</span></div>
            ${evals.length ? `
            <div class="verdict-bar" role="img" aria-label="${escapeHtml(verdictAria)}">${verdictBar}</div>
            <div class="bar-legend">${verdictLegend}</div>` : '<div class="bar-empty">0 evaluations recorded</div>'}
          </div>
        </div>
        <div class="truth-side">
          <div class="bar-title">Evidence coverage <span>whole = ${evidence.total} check${evidence.total === 1 ? '' : 's'}</span></div>
          ${evidence.total ? `
          <div class="coverage-bar" role="img" aria-label="${escapeHtml(coverageAria)}">${coverageBar}</div>
          <div class="bar-legend">${coverageLegend}</div>` : '<div class="bar-empty">0 mandatory checks recorded</div>'}
          <ul class="state-list">
            ${milestones.map(m => `<li class="state-item${m.done ? ' done' : ''}"><span class="state-mark" aria-hidden="true">${m.done ? '✓' : '○'}</span><span>${escapeHtml(m.text)}</span></li>`).join('')}
          </ul>
        </div>
      </section>
      <div class="grid-2">
        <div class="stack">
          <div class="card">
            <div class="card-pad section-head"><h2>Recent evaluations</h2><a class="btn ghost" href="#/roles/${ar.id}/evaluations">View all</a></div>
            ${recent.length ? `
            <div class="table-wrap"><table>
              <thead><tr><th>Time</th><th>Verdict</th><th>Score</th><th>Confidence</th><th>Version</th><th></th></tr></thead>
              <tbody>${recent.map(e => `<tr>
                <td class="small">${fmtDate(e.timestamp)}</td>
                <td><span class="verdict"><span class="dot ${verdictDot(e)}"></span>${escapeHtml(verdictLabel(e))}</span></td>
                <td>${scoreLabel(e)}</td>
                <td>${escapeHtml(confidenceLabel(e))}</td>
                <td><span class="chip mono">v${e.configVersion}</span></td>
                <td><a href="#/roles/${ar.id}/evaluations/${e.id}">View</a></td>
              </tr>`).join('')}</tbody>
            </table></div>` : `<div class="empty"><h3>No evaluations yet</h3><p>${version ? 'When evaluations are run from the extension using this active role, results appear here.' : 'Publish a configuration before evaluations can run.'}</p><a class="btn" href="#/roles/${ar.id}/configuration">Review configuration</a></div>`}
          </div>
          <div class="card card-pad">
            <div class="section-head"><h2>Needs attention</h2><a class="btn ghost" href="#/roles/${ar.id}/intelligence">Open intelligence</a></div>
            ${noEvals ? '<p class="muted">Not enough data yet. Intelligence highlights appear after evaluations are available.</p>' : `
            <ul class="list">
              ${gaps.length ? gaps.map(g => `<li><strong>${escapeHtml(g.req)}</strong> had missing evidence in ${g.count} of ${completed.length} completed v${version} evaluations.</li>`).join('') : '<li>No recurring mandatory-evidence gaps in this version.</li>'}
              ${unknownNotice ? `<li><strong>Notice period</strong> was unknown in ${unknownNotice} completed evaluation${unknownNotice === 1 ? '' : 's'}. Unknown is shown separately from a failed requirement.</li>` : ''}
              ${counts.failed ? `<li><strong>${counts.failed} evaluation${counts.failed === 1 ? '' : 's'} failed</strong> and ${counts.failed === 1 ? 'has' : 'have'} no score or verdict.</li>` : ''}
            </ul>
            <p class="small muted" style="margin-top:10px">Highlights are derived from simulated v${version} records in this demo module.</p>`}
          </div>
        </div>
        <div class="stack">
          <div class="card card-pad">
            <div class="section-head"><h2>Role snapshot</h2><span class="chip ${version ? '' : 'paused'}">${version ? 'v' + version : 'Draft config'}</span></div>
            <div class="kv">
              <div class="k">Role</div><div>${escapeHtml(ar.title)}</div>
              <div class="k">Location</div><div>${escapeHtml(ar.location || '—')}</div>
              <div class="k">Employment</div><div>${escapeHtml(ar.employmentType || '—')}</div>
              <div class="k">Experience</div><div>${escapeHtml(cfg.experience || '—')}</div>
              <div class="k">Notice period</div><div>${escapeHtml(cfg.noticePeriod || '—')}</div>
              <div class="k">Strictness</div><div>${escapeHtml(cfg.strictness || '—')}</div>
            </div>
            <div class="divider"></div>
            <div class="small muted" style="margin-bottom:6px">Mandatory requirements</div>
            <ul class="list">${(cfg.mandatory || []).length ? cfg.mandatory.map(m => `<li>${escapeHtml(m)}</li>`).join('') : '<li>None recorded</li>'}</ul>
            <div style="margin-top:12px"><a class="btn" href="#/roles/${ar.id}/configuration">Edit configuration</a></div>
          </div>
          <div class="card card-pad">
            <h2 style="margin:0 0 8px;font-size:15px">Shared context</h2>
            <p class="small muted" style="margin:0">This active role is the same role the extension resolves. Switching roles here changes the global Paperclip context.</p>
          </div>
        </div>
      </div>`;
  }

  function renderNoActiveRole() {
    const roles = data.roles;
    return `
      <div class="page-header">
        <div>
          <div class="small muted" style="margin-bottom:6px">${companion()}Paperclip workspace</div>
          <h1 class="page-title">No active role selected</h1>
          <p class="page-sub">Paperclip evaluates candidates against the active role. Create a role or set an existing role as active. The assignment is shared across the website and extension.</p>
        </div>
        <div class="header-actions"><a class="btn primary" href="#/roles/new">Create role</a></div>
      </div>
      ${banner('info', 'Set an active role explicitly', 'Creating a role does not set it as active. Only Active lifecycle roles can be assigned; a published configuration is separately required before evaluations can run.')}
      <div class="card">
        <div class="card-pad section-head"><h2>Available roles</h2><a class="btn ghost" href="#/roles">Manage roles</a></div>
        ${roles.length ? `<div class="table-wrap"><table>
          <thead><tr><th>Role</th><th>Lifecycle</th><th>Version</th><th>Updated</th><th></th></tr></thead>
          <tbody>${roles.map(r => `<tr>
            <td><strong>${escapeHtml(r.title)}</strong><div class="small muted">${escapeHtml(r.location || '')}</div></td>
            <td><span class="chip ${r.lifecycle.toLowerCase()}">${escapeHtml(r.lifecycle)}</span></td>
            <td>${r.latestPublishedVersion ? `v${r.latestPublishedVersion}` : 'Not published'}</td>
            <td class="small">${fmtDay(r.updatedAt)}</td>
            <td style="white-space:nowrap">
              ${r.lifecycle === 'Active' ? `<button class="btn" data-activate="${r.id}">Set as active</button>${r.latestPublishedVersion === 0 ? '<div class="small muted" style="margin-top:4px">Not ready for evaluations</div>' : ''}` : `<a class="btn" href="#/roles/${r.id}">Open</a>`}
              ${r.lifecycle === 'Draft' ? `<button class="btn" data-confirm-open="activateLifecycle" data-role-id="${r.id}">Activate role</button>` : ''}
              ${r.lifecycle === 'Paused' ? `<button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate</button>` : ''}
              ${r.lifecycle === 'Archived' ? `<button class="btn" data-confirm-open="restore" data-role-id="${r.id}">Restore</button><button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate</button>` : ''}
            </td>
          </tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Create your first role</h3><p>A role defines what Paperclip evaluates against.</p><a class="btn primary" href="#/roles/new">Create role</a></div>`}
      </div>`;
  }

  function renderRoles() {
    const filter = window.__pcRoleFilter || 'All';
    const options = ['All', 'Draft', 'Active', 'Paused', 'Archived'];
    const rows = data.roles.filter(r => filter === 'All' || r.lifecycle === filter);
    return `
      <div class="page-header">
        <div><h1 class="page-title">Roles</h1><p class="page-sub">Create, configure, and manage roles. Exactly one Active lifecycle role may be the global active role.</p></div>
        <div class="header-actions"><a class="btn primary" href="#/roles/new">Create role</a></div>
      </div>
      <div class="filters">${options.map(o => `<button class="btn ${filter === o ? 'primary' : ''}" data-role-filter="${o}">${o}</button>`).join('')}</div>
      <div class="card">
        <div class="table-wrap"><table>
          <thead><tr><th>Role</th><th>Lifecycle</th><th>Latest version</th><th>Updated</th><th>Active assignment</th><th>Availability</th><th></th></tr></thead>
          <tbody>${rows.length ? rows.map(r => `<tr>
            <td><strong>${escapeHtml(r.title)}</strong><div class="small muted">${escapeHtml(r.location || '')} ${r.employmentType ? `· ${escapeHtml(r.employmentType)}` : ''}</div></td>
            <td><span class="chip ${r.lifecycle.toLowerCase()}">${escapeHtml(r.lifecycle)}</span></td>
            <td class="mono">${r.latestPublishedVersion ? 'v' + r.latestPublishedVersion : 'Not published'}</td>
            <td class="small">${fmtDay(r.updatedAt)}</td>
            <td>${r.active ? '<span class="chip active">Active role</span>' : '—'}</td>
            <td class="small muted">${isAssignmentEligible(r) ? (r.latestPublishedVersion ? 'Ready for evaluations' : 'Assignable; not evaluation-ready') : 'Not assignable while ' + r.lifecycle.toLowerCase()}</td>
            <td style="white-space:nowrap">
              <a class="btn" href="#/roles/${r.id}">Open</a>
              ${r.lifecycle === 'Active' && !r.active ? `<button class="btn" data-activate="${r.id}">Set as active</button>` : ''}
              ${r.lifecycle === 'Draft' ? `<button class="btn" data-confirm-open="activateLifecycle" data-role-id="${r.id}">Activate role</button>` : ''}
              ${r.lifecycle === 'Paused' ? `<button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate</button><button class="btn danger" data-archive="${r.id}">Archive</button>` : ''}
              ${r.lifecycle === 'Archived' ? `<button class="btn" data-confirm-open="restore" data-role-id="${r.id}">Restore</button><button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate</button>` : ''}
            </td>
          </tr>`).join('') : `<tr><td colspan="7"><div class="empty"><h3>No ${filter === 'All' ? '' : filter.toLowerCase() + ' '}roles</h3><p>Choose another filter or create a role.</p></div></td></tr>`}</tbody>
        </table></div>
      </div>`;
  }

  function renderRoleNew() {
    return `
      <div class="page-header"><div><a class="back" href="#/roles">← Back to roles</a><h1 class="page-title">Create role</h1><p class="page-sub">Creates a Draft role. Publishing, lifecycle activation, and global assignment are separate explicit steps.</p></div></div>
      <div class="card card-pad" style="max-width:900px">
        <form id="roleCreateForm">
          <div class="form-grid">
            <div class="field"><label for="title">Role title *</label><input id="title" required value="Product Designer" /></div>
            <div class="field"><label for="location">Location</label><input id="location" value="Bengaluru" /></div>
            <div class="field"><label for="employmentType">Employment type</label><input id="employmentType" value="Full-time" /></div>
            <div class="field"><label for="strictness">Strictness</label><select id="strictness"><option>Standard</option><option>Strict</option><option>Light</option></select></div>
          </div>
          <div class="field"><label for="jobDescription">Job description *</label><textarea id="jobDescription" required>Design clear, evidence-oriented product experiences for recruiters.</textarea></div>
          <div class="form-grid">
            <div class="field"><label for="mandatory">Mandatory requirements (one per line) *</label><textarea id="mandatory">Product design experience
UX reasoning
Design systems</textarea></div>
            <div class="field"><label for="preferred">Preferred requirements (one per line)</label><textarea id="preferred">B2B SaaS experience
Prototyping</textarea></div>
          </div>
          <div class="form-grid">
            <div class="field"><label for="experience">Experience requirement</label><input id="experience" value="3+ years" /></div>
            <div class="field"><label for="noticePeriod">Notice period rule</label><input id="noticePeriod" value="<= 30 days" /></div>
          </div>
          <div class="banner info"><div><strong>Not activated or assigned automatically.</strong><div class="small" style="margin-top:4px">After creation, publish a configuration, activate the Draft → Active lifecycle, then explicitly set the role as active.</div></div></div>
          <div class="header-actions"><a class="btn" href="#/roles">Cancel</a><button class="btn primary" type="submit">Create draft role</button></div>
        </form>
      </div>`;
  }

  function renderRoleDetail(roleId) {
    const r = byId(roleId);
    if (!r) return renderNotFound('Role not found');
    const evals = evalsForRole(r.id);
    const actions = [];
    if (r.lifecycle === 'Active' && !r.active) actions.push(`<button class="btn primary" data-activate="${r.id}">Set as active</button>`);
    if (r.lifecycle === 'Draft') actions.push(`<button class="btn" data-confirm-open="activateLifecycle" data-role-id="${r.id}">Activate role (Draft → Active)</button>`);
    if (r.lifecycle === 'Paused') {
      actions.push(`<button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate (Paused → Active)</button>`);
      actions.push(`<button class="btn danger" data-archive="${r.id}">Archive</button>`);
    }
    if (r.lifecycle === 'Archived') {
      actions.push(`<button class="btn" data-confirm-open="restore" data-role-id="${r.id}">Restore to Draft</button>`);
      actions.push(`<button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate (Archived → Active)</button>`);
    }
    if (r.lifecycle === 'Active') {
      actions.push(`<button class="btn" data-pause="${r.id}">Pause</button>`);
      actions.push(`<button class="btn danger" data-archive="${r.id}">Archive</button>`);
    }
    return `
      <div class="page-header">
        <div><a class="back" href="#/roles">← Back to roles</a><h1 class="page-title">${escapeHtml(r.title)}</h1>
        <p class="page-sub"><span class="chip ${r.lifecycle.toLowerCase()}">${escapeHtml(r.lifecycle)}</span> ${r.latestPublishedVersion ? `<span class="chip mono">Config v${r.latestPublishedVersion}</span>` : '<span class="chip paused">No published version</span>'} ${r.active ? '<span class="chip active">Global active role</span>' : ''}</p></div>
        <div class="header-actions">${actions.join('')}</div>
      </div>
      <div class="grid-2">
        <div class="card card-pad">
          <h3>Role summary</h3>
          <div class="kv">
            <div class="k">Location</div><div>${escapeHtml(r.location || '—')}</div>
            <div class="k">Employment</div><div>${escapeHtml(r.employmentType || '—')}</div>
            <div class="k">Latest version</div><div class="mono">${r.latestPublishedVersion ? 'v' + r.latestPublishedVersion : 'Not published'}</div>
            <div class="k">Evaluations</div><div>${evals.length}</div>
            <div class="k">Last evaluation</div><div>${evals[0] ? fmtDate(evals[0].timestamp) : 'No evaluations yet'}</div>
          </div>
          <div class="divider"></div>
          <div class="header-actions">
            <a class="btn" href="#/roles/${r.id}/configuration">Configuration</a>
            <a class="btn" href="#/roles/${r.id}/evaluations">Evaluations</a>
            <a class="btn" href="#/roles/${r.id}/intelligence">Intelligence</a>
          </div>
        </div>
        <div class="card card-pad">
          <h3>Lifecycle rules</h3>
          <ul class="list small">
            <li>Only Active lifecycle roles can be set as the global active role.</li>
            <li>A published configuration is required before evaluations can run; it is not required for assignment.</li>
            <li>Pausing or archiving the active role clears the assignment; no replacement is selected.</li>
            <li>Creating a role does not change the active assignment.</li>
            <li>Evaluation history remains pinned to its original configuration version.</li>
          </ul>
        </div>
      </div>`;
  }

  function captureConfigDraft(r) {
    const value = (id) => { const el = $('#' + id); return el ? el.value.trim() : ''; };
    const linesFrom = (id) => value(id).split('\n').map(s => s.trim()).filter(Boolean);
    if (!$('#cfgTitle')) return null;
    const payload = {
      title: value('cfgTitle'), jobDescription: value('cfgDesc'), mandatory: linesFrom('cfgMandatory'),
      preferred: linesFrom('cfgPreferred'), experience: value('cfgExp'), noticePeriod: value('cfgNotice'),
      strictness: value('cfgStrict'), knockoutRules: linesFrom('cfgKnockout')
    };
    api.saveDraft(r.id, payload);
    return payload;
  }

  function renderConfig(roleId) {
    const r = byId(roleId);
    if (!r) return renderNotFound('Role not found');
    const versions = [...(r.versions || [])].reverse();
    const published = r.latestPublishedVersion > 0;
    const cfg = editorConfig(r);
    const stale = !!window.__pcConfigStale;
    const disabled = stale ? 'aria-disabled="true" title="Reload latest before editing"' : '';
    const actions = [];
    if (r.lifecycle === 'Active' && !r.active) actions.push(`<button class="btn primary" data-activate="${r.id}">Set as active</button>`);
    if (r.lifecycle === 'Draft') actions.push(`<button class="btn" data-confirm-open="activateLifecycle" data-role-id="${r.id}">Activate role (Draft → Active)</button>`);
    if (r.lifecycle === 'Paused') actions.push(`<button class="btn" data-confirm-open="reactivate" data-role-id="${r.id}">Reactivate</button>`);
    if (r.lifecycle === 'Archived') actions.push(`<button class="btn" data-confirm-open="restore" data-role-id="${r.id}">Restore to Draft</button>`);
    actions.push(`<button class="btn" id="saveDraft" data-role="${r.id}" ${disabled}>Save draft changes</button>`);
    if (r.draft) actions.push(`<button class="btn" id="discardDraft" data-role="${r.id}" ${disabled}>Discard draft</button>`);
    actions.push(`<button class="btn primary" id="publishVersion" data-role="${r.id}" ${disabled}>Publish new version</button>`);

    const banners = [];
    if (stale) banners.push(banner('error', 'Configuration conflict', 'This configuration was changed elsewhere. Reload the latest state before editing; publishing is blocked to prevent a silent overwrite.',
      `<button class="btn" id="reloadLatestConfig">Reload latest draft</button>`));
    if (!published) banners.push(banner('warn', 'No published configuration', 'Publish a version before this role can be used for evaluations. Assignment is a separate lifecycle action.'));
    if (r.draft) banners.push(banner('warn', 'Unpublished changes', 'These edits are draft changes only. Evaluations continue to use the latest published version until Publish creates a new version.'));

    return `
      <div class="page-header">
        <div><a class="back" href="#/roles/${r.id}">← Back to role</a><h1 class="page-title">Configuration</h1>
        <p class="page-sub">${escapeHtml(r.title)} · ${published ? `Current published version <span class="mono">v${r.latestPublishedVersion}</span>` : 'No published version yet'} ${r.draft ? '<span class="chip paused">Unpublished changes</span>' : ''}</p></div>
        <div class="header-actions">${actions.join('')}</div>
      </div>
      ${banners.join('')}
      <div class="grid-2">
        <div class="card card-pad">
          <h3>Role configuration</h3>
          <div class="field"><label for="cfgTitle">Role title</label><input id="cfgTitle" value="${escapeHtml(cfg.title || r.title)}" /></div>
          <div class="field"><label for="cfgDesc">Job description</label><textarea id="cfgDesc">${escapeHtml(cfg.jobDescription || '')}</textarea></div>
          <div class="form-grid">
            <div class="field"><label for="cfgMandatory">Mandatory requirements (one per line)</label><textarea id="cfgMandatory">${escapeHtml((cfg.mandatory || []).join('\n'))}</textarea></div>
            <div class="field"><label for="cfgPreferred">Preferred requirements (one per line)</label><textarea id="cfgPreferred">${escapeHtml((cfg.preferred || []).join('\n'))}</textarea></div>
          </div>
          <div class="form-grid">
            <div class="field"><label for="cfgExp">Experience requirement</label><input id="cfgExp" value="${escapeHtml(cfg.experience || '')}" /></div>
            <div class="field"><label for="cfgNotice">Notice period rule</label><input id="cfgNotice" value="${escapeHtml(cfg.noticePeriod || '')}" /></div>
          </div>
          <div class="form-grid">
            <div class="field"><label for="cfgStrict">Strictness</label><select id="cfgStrict"><option ${cfg.strictness === 'Light' ? 'selected' : ''}>Light</option><option ${cfg.strictness === 'Standard' ? 'selected' : ''}>Standard</option><option ${cfg.strictness === 'Strict' ? 'selected' : ''}>Strict</option></select></div>
            <div class="field"><label for="cfgKnockout">Knockout rules (one per line)</label><textarea id="cfgKnockout">${escapeHtml((cfg.knockoutRules || []).join('\n'))}</textarea></div>
          </div>
          <p class="small muted">Edits are kept as draft changes. Only Publish creates an immutable version; existing evaluations are never recalculated.</p>
        </div>
        <div class="stack">
          <div class="card card-pad">
            <h3>Version history</h3>
            ${versions.length ? `<ul class="list">${versions.map(v => `<li>
              <div style="display:flex;justify-content:space-between;gap:8px"><strong class="mono">v${v.version}</strong><span class="small muted">${fmtDay(v.publishedAt)}</span></div>
              <div class="small muted">${escapeHtml(v.summary)}</div>
              <div class="small muted">Author: ${escapeHtml(v.author || 'Unknown')}</div>
            </li>`).join('')}</ul>` : '<p class="muted small">No published versions yet.</p>'}
          </div>
          <div class="card card-pad">
            <h3>Version comparison</h3>
            ${versions.length >= 2 ? `
              <div class="field"><label for="cmpA">Compare version</label>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                  <select id="cmpA">${versions.map(v => `<option value="${v.version}">v${v.version}</option>`).join('')}</select>
                  <span class="muted">vs</span>
                  <select id="cmpB">${versions.slice(1).concat(versions[0]).map(v => `<option value="${v.version}" ${v.version === versions[1].version ? 'selected' : ''}>v${v.version}</option>`).join('')}</select>
                  <button class="btn" id="runCompare" data-role="${r.id}">Compare</button>
                </div>
              </div>
              <div id="compareResult" class="small muted">Summary comparison only. <span class="chip neutral">Proposal</span> field-level diff UI; evaluations are never recalculated.</div>
            ` : '<p class="muted small">Publish at least two versions to compare changes.</p>'}
          </div>
        </div>
      </div>`;
  }

  function publishVersion(r) {
    const stale = !!window.__pcConfigStale;
    const payload = captureConfigDraft(r) || clone(publishedConfig(r));
    const result = api.publishVersion(r.id, stale, payload);
    window.__pcPublishNote = result.note;
    render();
  }

  function compareVersions(roleId) {
    const r = byId(roleId);
    const out = $('#compareResult');
    if (!r || !out) return;
    const a = $('#cmpA') ? $('#cmpA').value : null;
    const b = $('#cmpB') ? $('#cmpB').value : null;
    const va = (r.versions || []).find(v => String(v.version) === String(a));
    const vb = (r.versions || []).find(v => String(v.version) === String(b));
    if (!va || !vb) return;
    out.innerHTML = `<div style="margin-top:8px">
      <div><strong class="mono">v${va.version}</strong> (${fmtDay(va.publishedAt)}): ${escapeHtml(va.summary)}</div>
      <div style="margin-top:4px"><strong class="mono">v${vb.version}</strong> (${fmtDay(vb.publishedAt)}): ${escapeHtml(vb.summary)}</div>
      <div style="margin-top:4px" class="muted">Recorded changes: ${escapeHtml((va.changes || []).join(', ') || 'None listed')} → ${escapeHtml((vb.changes || []).join(', ') || 'None listed')}</div>
    </div>
    <p class="small muted" style="margin-top:6px">Informational summary comparison. <span class="chip neutral">Proposal</span> field-level diff UI; evaluations are never recalculated.</p>`;
  }

  function renderEvaluations(roleId) {
    const r = byId(roleId);
    if (!r) return renderNotFound('Role not found');
    const evals = evalsForRole(r.id);
    const versions = [...new Set(evals.map(e => e.configVersion))].sort((a, b) => b - a);
    const selectedVersion = window.__pcFilterVersion || 'all';
    const selectedVerdict = window.__pcFilterVerdict || 'all';
    const selectedStatus = window.__pcFilterStatus || 'all';
    const filtered = evals.filter(e => {
      const versionOk = selectedVersion === 'all' || String(e.configVersion) === String(selectedVersion);
      const verdictOk = selectedVerdict === 'all' || (e.status === 'Completed' && e.verdict === selectedVerdict);
      const statusOk = selectedStatus === 'all' || e.status === selectedStatus;
      return versionOk && verdictOk && statusOk;
    });
    return `
      <div class="page-header">
        <div><a class="back" href="#/">← Back to workspace</a><h1 class="page-title">Evaluations</h1><p class="page-sub">${escapeHtml(r.title)} · Version-aware, immutable history. Failed is a status, not a verdict.</p></div>
      </div>
      <div class="card card-pad">
        <div class="filters">
          <label class="small">Version <select id="filterVersion"><option value="all">All versions</option>${versions.map(v => `<option value="${v}" ${String(selectedVersion) === String(v) ? 'selected' : ''}>v${v}</option>`).join('')}</select></label>
          <label class="small">Verdict <select id="filterVerdict"><option value="all">All verdicts</option>${VERDICTS.map(v => `<option value="${v}" ${selectedVerdict === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="small">Status <select id="filterStatus"><option value="all">All statuses</option><option value="Completed" ${selectedStatus === 'Completed' ? 'selected' : ''}>Completed</option><option value="Failed" ${selectedStatus === 'Failed' ? 'selected' : ''}>Failed</option></select></label>
        </div>
        ${evals.length === 0 ? `<div class="empty"><h3>No evaluations yet</h3><p>${isEvaluationReady(r) ? 'Evaluations run from the Paperclip extension will appear here.' : 'Publish a configuration before evaluations can run for this role.'}</p></div>` : filtered.length ? `<div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Time</th><th>Verdict</th><th>Score</th><th>Confidence</th><th>Config</th><th>Status</th><th></th></tr></thead>
          <tbody>${filtered.map(e => `<tr>
            <td class="mono">${escapeHtml(e.id)}</td>
            <td class="small">${fmtDate(e.timestamp)}</td>
            <td><span class="verdict"><span class="dot ${verdictDot(e)}"></span>${escapeHtml(verdictLabel(e))}</span></td>
            <td>${scoreLabel(e)}</td>
            <td>${escapeHtml(confidenceLabel(e))}</td>
            <td><span class="chip mono">v${e.configVersion}</span></td>
            <td class="small">${escapeHtml(e.status)}</td>
            <td><a href="#/roles/${r.id}/evaluations/${e.id}">Open</a></td>
          </tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>No evaluations match this view</h3><p>Try clearing filters or selecting another version.</p><button class="btn" id="clearEvalFilters">Clear filters</button></div>`}
        <p class="small muted" style="margin-top:12px">Confidence scale is a <span class="chip neutral">Proposal</span>: High / Medium / Low / Unknown.</p>
      </div>`;
  }

  function renderEvalDetail(roleId, evalId) {
    const r = byId(roleId);
    if (!r) return renderNotFound('Role not found');
    const e = data.evaluations.find(x => x.id === evalId && x.roleId === roleId);
    if (!e) return renderNotFound('Evaluation not found');
    const version = (r.versions || []).find(v => v.version === e.configVersion);
    const failed = e.status === 'Failed';
    const reqRows = (rows) => rows && rows.length ? `<div class="table-wrap"><table><thead><tr><th>Requirement</th><th>Result</th><th>Evidence</th><th>Impact</th><th>Notes</th></tr></thead><tbody>${rows.map(x => `<tr>
      <td>${escapeHtml(x.req)}</td><td>${escapeHtml(x.result)}</td><td>${escapeHtml(x.evidence)}</td><td>${escapeHtml(x.impact)}</td><td class="small muted">${escapeHtml(x.note)}</td>
    </tr>`).join('')}</tbody></table></div>` : `<p class="muted small">No requirements to display.</p>`;
    return `
      <div class="page-header">
        <div><a class="back" href="#/roles/${r.id}/evaluations">← Back to evaluations</a><h1 class="page-title mono">${escapeHtml(e.id)}</h1>
        <p class="page-sub">Evaluated against Configuration <span class="mono">v${e.configVersion}</span>${version ? ` published ${fmtDay(version.publishedAt)}` : ''} · This record was not recalculated.</p></div>
        <div class="header-actions"><a class="btn" href="#/roles/${r.id}/configuration">View configuration</a></div>
      </div>
      ${failed ? banner('error', 'Evaluation failed', e.failureMessageSafe || 'The evaluation could not be completed. No score or verdict was fabricated.') : ''}
      <div class="card card-pad" style="margin-bottom:16px">
        <div class="section-head"><h2>Assessment summary</h2><span class="chip ${failed ? 'paused' : ''}">${escapeHtml(e.status)}</span></div>
        <div class="grid-4">
          <div><div class="small muted">Verdict</div><div style="font-size:18px;font-weight:600;display:flex;align-items:center;gap:8px;margin-top:4px"><span class="dot ${verdictDot(e)}"></span>${escapeHtml(verdictLabel(e))}</div></div>
          <div><div class="small muted">Score</div><div style="font-size:18px;font-weight:600;margin-top:4px">${scoreLabel(e)}${scoreLabel(e) !== '—' ? ' / 100' : ''}</div></div>
          <div><div class="small muted">Confidence <span class="chip neutral">Proposal</span></div><div style="font-size:18px;font-weight:600;margin-top:4px">${escapeHtml(confidenceLabel(e))}</div></div>
          <div><div class="small muted">Knockout</div><div style="font-size:14px;margin-top:6px">${e.knockout && e.knockout.length ? escapeHtml(e.knockout.join('; ')) : 'None'}</div></div>
        </div>
        <div class="divider"></div>
        <p style="margin:0;max-width:760px">${escapeHtml(e.summary || '')}</p>
      </div>
      <div class="stack">
        <div class="card"><div class="card-pad section-head"><h2>Mandatory requirements</h2><span class="small muted">Knockout rules are assessed separately from weighted score.</span></div>${reqRows(e.mandatory)}</div>
        <div class="card"><div class="card-pad section-head"><h2>Preferred requirements</h2><span class="small muted">Preferred never silently becomes mandatory.</span></div>${reqRows(e.preferred)}</div>
        <div class="grid-2">
          <div class="card card-pad"><h3>Experience & notice period</h3>
            <div class="kv"><div class="k">Experience</div><div>${escapeHtml(e.experience?.result || 'Unknown')} — ${escapeHtml(e.experience?.note || 'Not assessed')}</div><div class="k">Notice period</div><div>${escapeHtml(e.notice?.result || 'Unknown')} — ${escapeHtml(e.notice?.note || 'Not assessed')}</div></div>
          </div>
          <div class="card card-pad"><h3>Strengths & gaps</h3>
            <div class="small muted">Strengths</div><ul class="list">${(e.strengths || []).map(x => `<li>${escapeHtml(x)}</li>`).join('') || '<li>None recorded</li>'}</ul>
            <div class="small muted" style="margin-top:10px">Gaps</div><ul class="list">${(e.gaps || []).map(x => `<li>${escapeHtml(x)}</li>`).join('') || '<li>None recorded</li>'}</ul>
          </div>
        </div>
        <div class="card card-pad"><h3>Reasoning</h3><p style="max-width:760px">${escapeHtml(e.reasoning || '')}</p></div>
        <div class="card card-pad"><h3>Metadata</h3><div class="kv">
          <div class="k">Evaluation ID</div><div class="mono">${escapeHtml(e.id)}</div>
          <div class="k">Role</div><div>${escapeHtml(r.title)}</div>
          <div class="k">Configuration</div><div class="mono">v${e.configVersion}</div>
          <div class="k">Timestamp</div><div>${fmtDate(e.timestamp)}</div>
          <div class="k">Engine / rubric</div><div class="mono">${escapeHtml(e.engineVersion || '—')} · ${escapeHtml(e.rubricVersion || '—')}</div>
          <div class="k">Identity data</div><div class="muted">Not retained by Paperclip.</div>
        </div></div>
      </div>`;
  }

  function renderIntelligence(roleId) {
    const r = byId(roleId);
    if (!r) return renderNotFound('Role not found');
    const evals = evalsForRole(r.id);
    const versions = [...new Set(evals.map(e => e.configVersion))].sort((a, b) => b - a);
    const selected = window.__pcIntelVersion || String(r.latestPublishedVersion || (versions[0] ?? 'none'));
    const compare = selected === 'compare';
    const scope = evals.filter(e => String(e.configVersion) === selected && e.status === 'Completed');
    const counts = verdictCounts(scope);
    const gaps = gapHighlights(scope);
    const confidences = confidenceCounts(scope);
    const suppressed = scope.length < SUPPRESSION_MIN;
    const options = versions.map(v => `<option value="${v}" ${String(selected) === String(v) ? 'selected' : ''}>v${v}</option>`).join('');
    const comparison = versions.map(v => {
      const group = evals.filter(e => e.configVersion === v && e.status === 'Completed');
      const c = verdictCounts(group);
      const small = group.length < SUPPRESSION_MIN;
      return `<tr>
        <td class="mono">v${v}</td><td>${group.length}</td>
        <td>${small ? 'Suppressed (small cohort)' : `${c.strong} / ${c.match}`}</td>
        <td>${small ? 'Suppressed (small cohort)' : `${c.partial} / ${c.notrec} / ${c.insufficient}`}</td>
      </tr>`;
    }).join('');

    let body;
    if (compare) {
      body = `
        <div class="card card-pad" style="margin-bottom:16px">
          ${banner('info', 'Cross-version comparison', 'This is an explicit comparison across configuration versions. Aggregates are separated by version and never merged.')}
          <div class="table-wrap"><table>
            <thead><tr><th>Version</th><th>Completed</th><th>Strong Match / Match</th><th>Partial / Not rec. / Insufficient</th></tr></thead>
            <tbody>${comparison || '<tr><td colspan="4">No evaluations available.</td></tr>'}</tbody>
          </table></div>
          <p class="small muted" style="margin-top:10px">Cohorts below ${SUPPRESSION_MIN} completed evaluations are suppressed. No unique-candidate counts are calculated.</p>
        </div>`;
    } else if (scope.length === 0) {
      body = `<div class="card empty"><h3>No evaluations in this version</h3><p>Select another version, view evaluations, or use the explicit cross-version comparison.</p></div>`;
    } else if (suppressed) {
      body = `<div class="card empty"><h3>Not enough data to display breakdowns</h3><p>${scope.length} completed evaluations are available for v${selected}. Breakdowns are suppressed below ${SUPPRESSION_MIN} completed evaluations to reduce re-identification risk. <span class="chip neutral">Proposal</span> threshold.</p></div>`;
    } else {
      body = `
        <div class="grid-4">
          <div class="card metric"><div class="label">Completed (v${selected})</div><div class="value">${scope.length}</div><div class="note">Simulated prototype data.</div></div>
          <div class="card metric"><div class="label">Strong Match / Match</div><div class="value">${counts.strong + counts.match}</div></div>
          <div class="card metric"><div class="label">Partial Match</div><div class="value">${counts.partial}</div></div>
          <div class="card metric"><div class="label">Not Recommended / Insufficient</div><div class="value">${counts.notrec + counts.insufficient}</div></div>
        </div>
        <div class="grid-2">
          <div class="card card-pad"><h3>Mandatory requirement gaps</h3>
            <ul class="list">${gaps.length ? gaps.map(g => `<li>${escapeHtml(g.req)} — missing evidence in ${g.count} evaluation${g.count === 1 ? '' : 's'}</li>`).join('') : '<li>No recurring gaps in this version.</li>'}</ul>
          </div>
          <div class="card card-pad"><h3>Confidence pattern <span class="chip neutral">Proposal</span></h3>
            <ul class="list">${Object.keys(confidences).map(k => `<li>${escapeHtml(k)} — ${confidences[k]}</li>`).join('')}</ul>
            <p class="small muted" style="margin-top:10px">All counts are for v${selected}. No unique-candidate counts are calculated.</p>
          </div>
        </div>`;
    }

    return `
      <div class="page-header">
        <div><a class="back" href="#/">← Back to workspace</a><h1 class="page-title">Role Intelligence</h1><p class="page-sub">${escapeHtml(r.title)} · Aggregates are version-aware by default.</p></div>
        <div class="header-actions"><a class="btn" href="#/roles/${r.id}/evaluations">View evaluations</a></div>
      </div>
      <div class="card card-pad" style="margin-bottom:16px">
        <div class="filters">
          <label class="small">Version scope <select id="intelVersion">${versions.length ? options + '<option value="compare" ' + (compare ? 'selected' : '') + '>All versions (explicit comparison)</option>' : '<option value="none">No versions</option>'}</select></label>
          <span class="chip neutral">Cross-version comparisons must be explicitly labelled.</span>
        </div>
      </div>
      ${body}`;
  }

  function renderSettings(tab) {
    const active = tab || 'account';
    const tabLink = (id, label) => `<a class="btn ${active === id ? 'primary' : ''}" href="#/settings/${id}">${label}</a>`;
    let body;
    if (active === 'privacy') {
      body = `
        <div class="card card-pad" style="max-width:780px">
          <h3>Privacy & data controls</h3>
          <ul class="list small">
            <li>Evaluation records do not retain candidate identity data in Paperclip.</li>
            <li>Each evaluation is pinned to the exact configuration version used at evaluation time.</li>
            <li>Insufficient cohorts are suppressed in role intelligence below ${SUPPRESSION_MIN} completed evaluations <span class="chip neutral">Proposal</span>.</li>
            <li><span class="chip neutral">Proposal</span> Retention periods and export/delete controls require policy confirmation before implementation.</li>
          </ul>
          <div class="divider"></div>
          <p class="small muted">No data is sent anywhere from this module. All records shown are fictional.</p>
        </div>`;
    } else if (active === 'prototype') {
      body = `
        <div class="card card-pad" style="max-width:780px">
          <h3>Demo state controls</h3>
          <p class="small muted">Use these controls to reach simulated states without a backend. Domain changes pass through the mock API seam and are held in memory until reload.</p>
          <div class="header-actions">
            <button class="btn" data-confirm-open="clearActive">Clear active role</button>
            <button class="btn" id="simulateStaleRole">Simulate role switched elsewhere</button>
            <button class="btn" id="simulateStaleConfig">Simulate config conflict</button>
            <button class="btn danger" data-confirm-open="reset">Reset simulated data</button>
          </div>
          <div class="divider"></div>
          <h3 style="font-size:13px">Authentication states</h3>
          <div class="header-actions">
            <button class="btn" id="simulateAuthExpired">Expired session</button>
            <button class="btn" id="simulateAuthUnavailable">Sign-in unavailable</button>
            <button class="btn" id="simulateSignOut">Sign out</button>
          </div>
          <div class="divider"></div>
          <h3 style="font-size:13px">States you can reach</h3>
          <ul class="list small">
            <li>No active role: clear the active role, then open Workspace.</li>
            <li>Unpublished changes: edit Configuration, then Save draft changes or Discard draft.</li>
            <li>Config conflict: simulate it on Configuration; publishing is blocked until reload.</li>
            <li>Role switched elsewhere: simulate it, then open Workspace and refresh shared context.</li>
            <li>Empty evaluations: create a role, publish v1, activate lifecycle, set as active, then open Evaluations.</li>
            <li>Failed evaluation: open EV-2026-00119 in the backend role's evaluation history.</li>
            <li>Insufficient evidence: open EV-2026-00122.</li>
            <li>Auth states: expired, unavailable, and unauthenticated sign-in.</li>
          </ul>
        </div>`;
    } else {
      const user = data.users[0] || { name: 'Recruiter', org: 'Organisation' };
      body = `
        <div class="card card-pad" style="max-width:780px">
          <h3>Account & organisation</h3>
          <div class="kv">
            <div class="k">Recruiter</div><div>${escapeHtml(user.name)} <span class="chip neutral">Simulated</span></div>
            <div class="k">Organisation</div><div>${escapeHtml(user.org)} <span class="chip neutral">Simulated</span></div>
            <div class="k">Active role</div><div>${activeRole() ? escapeHtml(activeRole().title) : '<span class="muted">No active role</span>'}</div>
            <div class="k">Session</div><div class="mono">${escapeHtml(window.__pcAuthState || 'authenticated')} · simulated</div>
          </div>
          <div class="divider"></div>
          <p class="small muted">The active role is stored by the real product and shared with the extension. This module keeps it in the mock API seam for demonstration.</p>
        </div>`;
    }
    return `
      <div class="page-header">
        <div><h1 class="page-title">Settings</h1><p class="page-sub">Account, organisation, privacy/data controls, and prototype state.</p></div>
      </div>
      <div class="filters">${tabLink('account', 'Account')}${tabLink('privacy', 'Privacy & data')}${tabLink('prototype', 'Demo state controls')}</div>
      ${body}`;
  }

  function renderNotFound(message) {
    return `<div class="card empty"><h3>${escapeHtml(message || 'Not found')}</h3><p>The item may have been removed or the link is incorrect.</p><a class="btn" href="#/">Return to workspace</a><div id="modalRoot"></div></div>`;
  }

  let modalState = null;

  function closeModal() {
    modalState = null;
    const root = $('#modalRoot');
    if (root) root.innerHTML = '';
  }
  function openModal(type, opts) { modalState = Object.assign({ type }, opts || {}); renderModal(); }
  function openConfirm(roleId, action, title, body) {
    openModal('confirm', { roleId, action, title, body });
  }

  function renderModal() {
    const root = $('#modalRoot');
    if (!root) return;
    if (!modalState) { root.innerHTML = ''; return; }
    let title = '', body = '';
    if (modalState.type === 'switcher') {
      const eligible = data.roles.filter(isAssignmentEligible);
      title = 'Set the active role';
      body = `
        <p class="small muted">The active role is shared across the website and extension. Only Active lifecycle roles are assignable; a published configuration is separately required before evaluations.</p>
        ${eligible.length ? `<div class="table-wrap"><table>
          <thead><tr><th>Role</th><th>Lifecycle</th><th>Version</th><th></th></tr></thead>
          <tbody>${eligible.map(r => `<tr>
            <td><strong>${escapeHtml(r.title)}</strong></td>
            <td><span class="chip active">Active lifecycle</span></td>
            <td class="mono">${r.latestPublishedVersion ? 'v' + r.latestPublishedVersion : 'Not published'}</td>
            <td>${r.active ? '<span class="chip active">Current</span>' : `<button class="btn primary" data-switch-role="${r.id}">Set active</button>`}</td>
          </tr>`).join('')}</tbody>
        </table></div>` : `<div class="empty"><h3>No eligible roles</h3><p>Only Active lifecycle roles can be assigned.</p></div>`}
        <div class="divider"></div>
        <div class="header-actions">
          <a class="btn" href="#/roles/new" data-modal-link>Create role</a>
          <a class="btn" href="#/roles" data-modal-link>Manage roles</a>
          ${activeRole() ? '<button class="btn danger" data-confirm-open="clearActive">Clear active role</button>' : ''}
        </div>`;
    } else if (modalState.type === 'actions') {
      const r = activeRole();
      title = 'Role actions';
      body = r ? `
        <p class="small muted">Actions for <strong>${escapeHtml(r.title)}</strong> (${r.latestPublishedVersion ? `Config <span class="mono">v${r.latestPublishedVersion}</span>` : 'no published config'}). Each action is confirmed before it changes state.</p>
        <div class="header-actions">
          <button class="btn" data-confirm-open="pause" data-role-id="${r.id}">Pause role</button>
          <button class="btn danger" data-confirm-open="archive" data-role-id="${r.id}">Archive role</button>
          <button class="btn" data-confirm-open="clearActive">Clear active assignment</button>
          <a class="btn" href="#/roles/${r.id}" data-modal-link>Open role</a>
        </div>
        <div class="divider"></div>
        <p class="small muted">Pausing or archiving clears the active assignment. No replacement role is selected automatically.</p>` : `
        <p class="muted">There is no active role. Create a role or set an existing Active lifecycle role as active.</p>`;
    } else if (modalState.type === 'confirm') {
      title = modalState.title || 'Confirm action';
      body = `<p style="max-width:640px">${escapeHtml(modalState.body || '')}</p>
        <div class="header-actions" style="margin-top:18px">
          <button class="btn" data-confirm-no>Cancel</button>
          <button class="btn primary" data-confirm-yes>Confirm</button>
        </div>`;
    }
    root.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
          <div class="modal-head"><h2>${escapeHtml(title)}</h2><button class="btn ghost" data-modal-close aria-label="Close dialog">Close</button></div>
          <div class="modal-body">${body}</div>
        </div>
      </div>`;
    const cancel = root.querySelector('[data-confirm-no]');
    if (cancel) cancel.focus();
  }

  function applyConfirm() {
    const s = modalState;
    if (!s) return;
    const r = s.roleId ? byId(s.roleId) : activeRole();
    if (s.action === 'setActive' || s.action === 'switch') {
      if (r && setActiveRole(r.id)) { closeModal(); navigate('#/'); render(); }
      return;
    }
    if (s.action === 'activateLifecycle' || s.action === 'reactivate' || s.action === 'restore' || s.action === 'pause' || s.action === 'archive') {
      if (r && api.transitionLifecycle(r.id, s.action)) {
        closeModal();
        if (s.action === 'pause' || s.action === 'archive') navigate('#/roles/' + r.id);
        render();
      }
      return;
    }
    if (s.action === 'clearActive') { clearActiveRole(); closeModal(); navigate('#/'); render(); return; }
    if (s.action === 'reset') {
      api.reset();
      window.__pcFilterVersion = 'all';
      window.__pcFilterVerdict = 'all';
      window.__pcFilterStatus = 'all';
      window.__pcIntelVersion = null;
      window.__pcRoleFilter = 'All';
      window.__pcStaleRole = false;
      window.__pcConfigStale = false;
      window.__pcAuthState = 'authenticated';
      closeModal(); navigate('#/settings/prototype'); render(); return;
    }
    if (s.action === 'saveDraft') {
      if (r) captureConfigDraft(r);
      closeModal(); render(); return;
    }
    if (s.action === 'discardDraft') {
      if (r) api.discardDraft(r.id);
      closeModal(); render(); return;
    }
    if (s.action === 'publishVersion') {
      closeModal();
      if (r) publishVersion(r);
      return;
    }
    closeModal();
  }

  function openConfirmFor(action) {
    const route = parseRoute();
    const roleId = action === 'clearActive' || action === 'reset'
      ? (activeRole() ? activeRole().id : null)
      : (route.params.roleId || (activeRole() ? activeRole().id : null));
    const titleOf = (id) => { const x = byId(id); return x ? x.title : 'this role'; };
    if (action === 'clearActive') openConfirm(roleId, action, 'Clear active role?', 'Paperclip will show the no-active-role setup state. No other role is selected automatically. Existing evaluations remain unchanged.');
    else if (action === 'pause') openConfirm(roleId, action, 'Pause this role?', 'Pausing clears the active assignment. The role cannot be used for evaluations until it is reactivated. Existing evaluation records remain unchanged.');
    else if (action === 'archive') openConfirm(roleId, action, 'Archive this role?', 'Archiving clears the active assignment and keeps the role for history only. Existing evaluation records remain unchanged.');
    else if (action === 'restore') openConfirm(roleId, action, 'Restore this role?', `Restoring ${titleOf(roleId)} returns it to Draft. Activation to Active is a separate explicit action; publish a configuration before evaluations.`);
    else if (action === 'activateLifecycle') openConfirm(roleId, action, 'Activate role lifecycle?', `This moves ${titleOf(roleId)} from Draft to Active. It does not change the global active role.`);
    else if (action === 'reactivate') openConfirm(roleId, action, 'Reactivate role lifecycle?', `This moves ${titleOf(roleId)} back to Active. Set it as the global active role separately; publishing is required before evaluations.`);
    else if (action === 'setActive') openConfirm(roleId, action, 'Set this role as active?', `${titleOf(roleId)} becomes the global active role for the website and extension. The previous role is not re-selected automatically.`);
    else if (action === 'switch') openConfirm(roleId, action, 'Set this role as active?', `${titleOf(roleId)} becomes the global active role for the website and extension. The previous role is not re-selected automatically.`);
    else if (action === 'reset') openConfirm(null, action, 'Reset prototype data?', 'All simulated roles, evaluations, filters, auth, and active-role state return to the seeded prototype data. This cannot be undone in this tab.');
    else if (action === 'saveDraft') openConfirm(roleId, action, 'Save draft changes?', 'Draft changes are kept separately from published versions. Evaluations continue to use the latest published version.');
    else if (action === 'discardDraft') openConfirm(roleId, action, 'Discard draft changes?', `Unpublished edits to ${titleOf(roleId)} are removed. Published versions and evaluations are unchanged.`);
    else if (action === 'publishVersion') openConfirm(roleId, action, 'Publish a new version?', 'Publishing creates a new immutable configuration version. Existing evaluations remain pinned to the version they used and are not recalculated.');
  }

  function onClick(e) {
    const t = e.target;
    const has = (attr) => t.hasAttribute && t.hasAttribute(attr);
    const close = (sel) => t.closest ? t.closest(sel) : null;
    if (has('data-modal-backdrop') || close('[data-modal-close]') || close('[data-modal-link]')) { closeModal(); return; }
    if (close('#openRoleSwitcher')) { openModal('switcher'); return; }
    if (close('#workspaceRoleActions')) { openModal('actions'); return; }
    if (has('data-confirm-no')) { closeModal(); return; }
    if (has('data-confirm-yes')) { applyConfirm(); return; }

    const confirmOpen = close('[data-confirm-open]');
    if (confirmOpen) {
      const action = confirmOpen.getAttribute('data-confirm-open');
      const explicitRole = confirmOpen.getAttribute('data-role-id');
      if (explicitRole) openConfirmForActionWithRole(action, explicitRole);
      else openConfirmFor(action);
      return;
    }
    const sw = close('[data-switch-role]');
    if (sw) { openConfirm(sw.getAttribute('data-switch-role'), 'switch', 'Set this role as active?', 'This role becomes the global active role for the website and extension. The previous role is not re-selected automatically.'); return; }
    const act = close('[data-activate]');
    if (act) { openConfirm(act.getAttribute('data-activate'), 'setActive', 'Set this role as active?', 'This role becomes the global active role for the website and extension. The previous role is not re-selected automatically.'); return; }
    const pause = close('[data-pause]');
    if (pause) { openConfirm(pause.getAttribute('data-pause'), 'pause', 'Pause this role?', 'Pausing clears the active assignment. Existing evaluation records remain unchanged.'); return; }
    const archive = close('[data-archive]');
    if (archive) { openConfirm(archive.getAttribute('data-archive'), 'archive', 'Archive this role?', 'Archiving clears the active assignment and keeps the role for history only.'); return; }
    const restore = close('[data-restore]');
    if (restore) { openConfirm(restore.getAttribute('data-restore'), 'restore', 'Restore this role?', 'Restoring returns the role to Draft. Activation is a separate explicit step.'); return; }

    const roleFilter = close('[data-role-filter]');
    if (roleFilter) { window.__pcRoleFilter = roleFilter.getAttribute('data-role-filter'); render(); return; }
    if (close('#refreshSharedContext')) { window.__pcStaleRole = false; render(); return; }
    if (close('#reloadLatestConfig')) { window.__pcConfigStale = false; render(); return; }
    if (close('#simulateStaleRole')) { window.__pcStaleRole = true; render(); return; }
    if (close('#simulateStaleConfig')) { window.__pcConfigStale = true; render(); return; }
    if (close('#simulateAuthExpired')) { window.__pcAuthState = 'expired'; render(); return; }
    if (close('#simulateAuthUnavailable')) { window.__pcAuthState = 'unavailable'; render(); return; }
    if (close('#simulateAuthRecover')) { window.__pcAuthState = 'authenticated'; navigate('#/'); render(); return; }
    if (close('#simulateSignOut')) { window.__pcAuthState = 'unauthenticated'; navigate('#/sign-in'); render(); return; }

    if (has('aria-disabled')) return;
    const publish = close('#publishVersion');
    if (publish) { openConfirmForActionWithRole('publishVersion', publish.getAttribute('data-role')); return; }
    const save = close('#saveDraft');
    if (save) { openConfirmForActionWithRole('saveDraft', save.getAttribute('data-role')); return; }
    const discard = close('#discardDraft');
    if (discard) { openConfirmForActionWithRole('discardDraft', discard.getAttribute('data-role')); return; }
    if (close('#runCompare')) { compareVersions(parseRoute().params.roleId); return; }
    if (close('#clearEvalFilters')) {
      window.__pcFilterVersion = 'all'; window.__pcFilterVerdict = 'all'; window.__pcFilterStatus = 'all'; render(); return;
    }
  }

  function openConfirmForActionWithRole(action, roleId) {
    const titleOf = (id) => { const x = byId(id); return x ? x.title : 'this role'; };
    if (action === 'publishVersion') openConfirm(roleId, action, 'Publish a new version?', 'Publishing creates a new immutable configuration version. Existing evaluations remain pinned to the version they used and are not recalculated.');
    else if (action === 'saveDraft') openConfirm(roleId, action, 'Save draft changes?', 'Draft changes are kept separately from published versions. Evaluations continue to use the latest published version.');
    else if (action === 'discardDraft') openConfirm(roleId, action, 'Discard draft changes?', `Unpublished edits to ${titleOf(roleId)} are removed. Published versions and evaluations are unchanged.`);
    else if (action === 'pause') openConfirm(roleId, action, 'Pause this role?', 'Pausing clears the active assignment. Existing evaluation records remain unchanged.');
    else if (action === 'archive') openConfirm(roleId, action, 'Archive this role?', 'Archiving clears the active assignment and keeps the role for history only.');
    else if (action === 'restore') openConfirm(roleId, action, 'Restore this role?', 'Restoring returns the role to Draft. Activation is a separate explicit step.');
    else if (action === 'activateLifecycle') openConfirm(roleId, action, 'Activate role lifecycle?', `This moves ${titleOf(roleId)} from Draft to Active. It does not change the global active role.`);
    else if (action === 'reactivate') openConfirm(roleId, action, 'Reactivate role lifecycle?', `This moves ${titleOf(roleId)} back to Active. Set it as the global active role separately; publishing is required before evaluations.`);
    else if (action === 'setActive') openConfirm(roleId, action, 'Set this role as active?', `${titleOf(roleId)} becomes the global active role for the website and extension. The previous role is not re-selected automatically.`);
    else openConfirmFor(action);
  }

  function onSubmit(e) {
    if (!e.target || e.target.id === 'signInForm') {
      if (!e.target) return;
      e.preventDefault();
      if (window.__pcAuthState === 'unavailable') { render(); return; }
      window.__pcAuthState = 'authenticated';
      const intended = window.__pcIntendedRoute && window.__pcIntendedRoute !== '#/sign-in' ? window.__pcIntendedRoute : '#/';
      navigate(intended); render(); return;
    }
    if (!e.target || e.target.id !== 'roleCreateForm') return;
    e.preventDefault();
    const f = e.target;
    const value = (id) => { const el = f.querySelector('#' + id); return el ? el.value.trim() : ''; };
    const lines = (id) => value(id).split('\n').map(s => s.trim()).filter(Boolean);
    const config = {
      title: value('title') || 'Untitled role', jobDescription: value('jobDescription'), mandatory: lines('mandatory'),
      preferred: lines('preferred'), experience: value('experience'), noticePeriod: value('noticePeriod'),
      strictness: value('strictness'), knockoutRules: []
    };
    const role = api.createRole(config, {
      location: value('location'),
      employmentType: value('employmentType')
    });
    navigate('#/roles/' + role.id + '/configuration'); render();
  }

  function onChange(e) {
    if (e.target.id === 'filterVersion') window.__pcFilterVersion = e.target.value;
    else if (e.target.id === 'filterVerdict') window.__pcFilterVerdict = e.target.value;
    else if (e.target.id === 'filterStatus') window.__pcFilterStatus = e.target.value;
    else if (e.target.id === 'intelVersion') window.__pcIntelVersion = e.target.value;
    else return;
    render();
  }

  function onInput(e) {
    const editable = ['cfgTitle', 'cfgDesc', 'cfgMandatory', 'cfgPreferred', 'cfgExp', 'cfgNotice', 'cfgStrict', 'cfgKnockout'];
    if (editable.indexOf(e.target.id) === -1) return;
    if (window.__pcConfigStale) return;
    const r = byId(parseRoute().params.roleId);
    if (!r) return;
    captureConfigDraft(r);
    const sub = $('.page-sub');
    if (sub && !sub.querySelector('.chip.paused')) {
      sub.insertAdjacentHTML('beforeend', ' <span class="chip paused">Unpublished changes</span>');
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && modalState) closeModal();
  }

  function render() {
    modalState = null;
    const route = parseRoute();
    const root = $('#appRoot');
    if (!root) return;
    if ((window.__pcAuthState || 'authenticated') !== 'authenticated' && route.name !== 'signIn') {
      window.__pcIntendedRoute = location.hash || '#/';
      root.innerHTML = renderSignIn();
      return;
    }
    let content;
    switch (route.name) {
      case 'signIn': content = renderSignIn(); break;
      case 'roles': content = renderRoles(); break;
      case 'roleNew': content = renderRoleNew(); break;
      case 'roleDetail': content = renderRoleDetail(route.params.roleId); break;
      case 'config': content = renderConfig(route.params.roleId); break;
      case 'evaluations': content = renderEvaluations(route.params.roleId); break;
      case 'evalDetail': content = renderEvalDetail(route.params.roleId, route.params.evalId); break;
      case 'intelligence': content = renderIntelligence(route.params.roleId); break;
      case 'settings': window.__pcSettingsTab = route.params.tab; content = renderSettings(route.params.tab); break;
      case 'workspace':
      default: content = renderWorkspace(); break;
    }
    if (window.__pcPublishNote) {
      content = banner('info', 'Configuration state', window.__pcPublishNote) + content;
      window.__pcPublishNote = null;
    }
    const navKey = (route.name === 'roleNew' || route.name === 'roleDetail') ? 'roles' : route.name;
    root.innerHTML = route.name === 'signIn' ? content : shell(content, navKey);
  }

  window.__pcAuthState = 'authenticated';
  window.__pcFilterVersion = 'all';
  window.__pcFilterVerdict = 'all';
  window.__pcFilterStatus = 'all';
  window.__pcRoleFilter = 'All';
  window.__pcIntelVersion = null;
  window.__pcStaleRole = false;
  window.__pcConfigStale = false;
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('hashchange', render);
  render();
})();
