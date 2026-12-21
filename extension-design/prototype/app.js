/* Paperclip Extension UX Simulator — isolated, fictional-data-only prototype.
   No production extension, API, auth, DB, or AI provider is contacted. */
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  const DEFAULT = {
    auth: 'Authenticated',
    role: 'backend',
    page: 'naukri-search',
    result: 'completed',
    draft: false,
    phase: 'idle',
    badges: false,
    modal: null,
    settingsOpen: false,
    notice: ''
  };

  const state = Object.assign({}, DEFAULT);
  let lastAction = null;
  let finishTimer = null;

  const ROLES = {
    backend: {
      id: 'role_backend',
      title: 'Senior Backend Engineer',
      lifecycle: 'Active',
      version: 3,
      publishedAt: '10 May 2026',
      location: 'Bengaluru'
    },
    platform: {
      id: 'role_platform',
      title: 'Platform Engineer',
      lifecycle: 'Active',
      version: 0,
      publishedAt: null,
      location: 'Remote (India)'
    },
    archived: {
      id: 'role_legacy',
      title: 'Legacy Portal Analyst',
      lifecycle: 'Archived',
      version: 2,
      publishedAt: '18 Mar 2026',
      location: 'Mumbai'
    }
  };

  const PAGES = {
    'naukri-search': {
      platform: 'Naukri',
      label: 'Search results',
      url: 'https://www.naukri.com/recruiter/search',
      kind: 'cards',
      action: 'Evaluate 3 candidate cards'
    },
    'naukri-profile': {
      platform: 'Naukri',
      label: 'Profile opened',
      url: 'https://www.naukri.com/recruiter/profile/C-01',
      kind: 'profile',
      action: 'Audit this profile',
      cv: true
    },
    'linkedin': {
      platform: 'LinkedIn Recruiter',
      label: 'Profile opened',
      url: 'https://www.linkedin.com/talent/profile/C-01',
      kind: 'profile',
      action: 'Audit LinkedIn profile',
      cv: false
    },
    unsupported: {
      platform: 'Unsupported page',
      label: 'Not supported',
      url: 'https://example.com/general-page',
      kind: 'none',
      action: 'Unsupported page'
    }
  };

  const CARDS = [
    {
      label: 'Candidate 01',
      designation: 'Backend Engineer · 6 years',
      skills: ['C# / .NET', 'SQL', 'API design'],
      notice: '25 days',
      verdict: 'Strong Match',
      score: 82,
      confidence: 'High',
      note: 'Mandatory evidence supported; notice stated.'
    },
    {
      label: 'Candidate 02',
      designation: 'Software Engineer · 4 years',
      skills: ['Java', 'SQL'],
      notice: 'Not stated',
      verdict: 'Partial Match',
      score: 61,
      confidence: 'Medium',
      note: 'SQL evidence partial; notice period unknown.'
    },
    {
      label: 'Candidate 03',
      designation: 'Engineer · 2 years',
      skills: ['General software'],
      notice: 'Not stated',
      verdict: 'Insufficient Evidence',
      score: null,
      confidence: 'Low',
      note: 'Too little evidence for a reliable verdict.'
    }
  ];

  function currentRole() {
    if (state.role === 'none' || state.role === 'archived') return null;
    if (state.role === 'unpublished') return ROLES.platform;
    return ROLES.backend;
  }

  function currentPage() { return PAGES[state.page] || PAGES.unsupported; }
  function roleVersion(role) { return role && role.version > 0 ? role.version : 0; }
  function isStaleRole() { return state.role === 'switched'; }
  function authReady() { return state.auth === 'Authenticated'; }

  function verdictClass(verdict) {
    const v = (verdict || '').toLowerCase();
    if (v.indexOf('strong') !== -1 || v === 'match') return 'match';
    if (v.indexOf('partial') !== -1) return 'partial';
    if (v.indexOf('not recommended') !== -1) return 'notrec';
    if (v.indexOf('insufficient') !== -1) return 'insufficient';
    if (v.indexOf('failed') !== -1) return 'failed';
    return 'insufficient';
  }

  function actionDisabledReason(role, page) {
    if (state.auth === 'Unavailable') return 'Paperclip API is unavailable. Retry the connection.';
    if (state.auth === 'Expired') return 'Your session expired. Sign in again.';
    if (state.auth === 'Unauthenticated') return 'Sign in to use Paperclip.';
    if (!role) return 'Set an active role in the web workspace first.';
    if (!roleVersion(role)) return 'Publish a configuration before evaluations can run.';
    if (page.kind === 'none') return 'This page is not supported by Paperclip.';
    return '';
  }

  function announce(message) {
    const el = $('#liveStatus');
    if (el) el.textContent = message;
  }

  function chip(text, kind) {
    return '<span class="chip ' + escapeHtml(kind || '') + '">' + escapeHtml(text) + '</span>';
  }

  function banner(kind, title, body, actionHtml) {
    return '<div class="banner ' + escapeHtml(kind) + '"><div><strong>' + escapeHtml(title) + '</strong><p>' + escapeHtml(body) + '</p></div>' +
      (actionHtml ? '<div>' + actionHtml + '</div>' : '') + '</div>';
  }

  function roleCard(role) {
    if (!role) {
      const archivedNote = state.role === 'archived'
        ? 'The only available role is Archived. Archived roles cannot be assigned or used for evaluations.'
        : 'Create or activate a role in the web workspace. Paperclip does not choose one automatically.';
      return '<div class="role-card"><div class="role-card-top"><div><div class="role-name">No active role</div>' +
        '<div class="role-meta">Shared context: empty</div></div>' + chip('Setup required', 'paused') + '</div>' +
        '<p class="notice">' + escapeHtml(archivedNote) + '</p></div>';
    }
    const versionText = roleVersion(role) ? 'Configuration v' + role.version : 'No published configuration';
    return '<div class="role-card"><div class="role-card-top"><div>' +
      '<div class="role-name">' + escapeHtml(role.title) + '</div>' +
      '<div class="role-meta">' + escapeHtml(versionText) + (role.publishedAt ? ' · published ' + escapeHtml(role.publishedAt) : '') + '</div>' +
      '</div>' + chip('Active', 'active') + '</div>' +
      '<div class="role-chips">' + chip(versionText, roleVersion(role) ? '' : 'paused') + chip('Shared with web') +
      (state.draft && roleVersion(role) ? chip('Unpublished changes', 'paused') : '') + '</div>' +
      (roleVersion(role) ? '' : '<p class="notice">This role can be assigned, but evaluations cannot run until a configuration is published.</p>') +
      '</div>';
  }

  function contextStrip(role, page) {
    const dataValue = page.kind === 'cards'
      ? CARDS.length + ' candidate cards'
      : (page.cv ? 'Attached CV detected' : (page.kind === 'profile' ? 'No attached CV' : 'No candidate data'));
    const items = [
      ['Platform', page.platform],
      ['Page', page.label],
      ['Auth', state.auth],
      ['Data', dataValue]
    ];
    return '<div class="context-strip">' + items.map(i =>
      '<div class="context-item"><span class="k">' + escapeHtml(i[0]) + '</span><span class="v">' + escapeHtml(i[1]) + '</span></div>'
    ).join('') + '</div>';
  }

  function banners(role, page) {
    const out = [];
    if (isStaleRole()) {
      out.push(banner('warn', 'Role switched elsewhere',
        'The global active role changed in the web workspace. Refresh shared context; Paperclip will not switch silently.',
        '<button class="btn small" type="button" data-action="refresh-context">Refresh shared context</button>'));
    }
    if (state.auth === 'Expired') {
      out.push(banner('warn', 'Session expired', 'Sign in again to continue evaluating against the active role.',
        '<button class="btn small" type="button" data-action="sign-in">Sign in again</button>'));
    } else if (state.auth === 'Unauthenticated') {
      out.push(banner('error', 'Not signed in', 'Sign in through the Paperclip web workspace to use this extension.',
        '<button class="btn small" type="button" data-action="sign-in">Sign in</button>'));
    } else if (state.auth === 'Unavailable') {
      out.push(banner('error', 'Paperclip API unavailable', 'No result can be produced while the backend is unavailable.',
        '<button class="btn small" type="button" data-action="retry">Retry connection</button>'));
    }
    if (role && !roleVersion(role)) {
      out.push(banner('warn', 'No published configuration', 'Publish a configuration in the web workspace before evaluations can run.',
        '<button class="btn small" type="button" data-action="open-web">Open web workspace</button>'));
    }
    if (role && roleVersion(role) && state.draft) {
      out.push(banner('warn', 'Unpublished configuration changes',
        'Evaluations continue to use Configuration v' + role.version + ' until a new version is published.'));
    }
    if (state.notice) {
      out.push(banner('info', 'Notice', state.notice));
    }
    return out.join('');
  }

  function resultsCard(role) {
    if (!roleVersion(role) || state.phase === 'loading') return '';
    const scenario = state.result;
    const failedLike = scenario === 'failed' || scenario === 'provider';
    if (!state.badges && failedLike) {
      const title = scenario === 'provider' ? 'Provider unavailable' : 'Evaluation failed';
      const body = scenario === 'provider'
        ? 'The evaluation provider was unavailable. No score or verdict was fabricated.'
        : 'The evaluation could not be completed. No score or verdict was fabricated.';
      return '<div class="results-card"><div class="results-head"><h3>Latest evaluation</h3>' + chip('Failed', 'error') + '</div>' +
        '<p class="notice">' + escapeHtml(body) + ' · ' + escapeHtml(title) + '</p></div>';
    }
    if (!state.badges) return '';
    const badges = badgeSet();
    const counts = { strong: 0, match: 0, partial: 0, notrec: 0, insufficient: 0 };
    badges.forEach(b => {
      if (b.verdict === 'Strong Match') counts.strong++;
      else if (b.verdict === 'Match') counts.match++;
      else if (b.verdict === 'Partial Match') counts.partial++;
      else if (b.verdict === 'Not Recommended') counts.notrec++;
      else counts.insufficient++;
    });
    const rows = [
      ['Strong Match', counts.strong],
      ['Match / Partial Match', counts.match + counts.partial],
      ['Not Recommended', counts.notrec],
      ['Insufficient Evidence', counts.insufficient]
    ];
    return '<div class="results-card"><div class="results-head"><h3>Latest evaluation</h3>' +
      chip('Configuration v' + role.version) + '</div>' +
      '<div class="verdict-counts">' + rows.map(r =>
        '<div class="count-item"><div class="n">' + r[1] + '</div><div class="l">' + escapeHtml(r[0]) + '</div></div>'
      ).join('') + '</div>' +
      (scenario === 'duplicate' ? '<p class="notice">Duplicate request protected. Existing minimised result shown.</p>' : '') +
      '<p class="notice">Pinned to Configuration v' + role.version + ' · not recalculated. Identity data: not retained by Paperclip.</p>' +
      '<button class="btn small" type="button" data-action="open-web">Open history in web</button></div>';
  }

  function settingsPanel() {
    return '<div class="settings-panel">' +
      '<div class="settings-row"><span class="k">Role source</span><span class="v">Backend authoritative · no local role config</span></div>' +
      '<div class="settings-row"><span class="k">Authentication</span><span class="v">Managed sign-in · ' + escapeHtml(state.auth) + '</span></div>' +
      '<div class="settings-row"><span class="k">Gemini key</span><span class="v">Server-side only in production</span></div>' +
      '<div class="settings-row"><span class="k">BYOK</span><span class="v">Disabled in production · ' + chip('Open decision D6', 'proposal') + '</span></div>' +
      '<div class="settings-row"><span class="k">Host permissions</span><span class="v">Narrow to supported platforms · ' + chip('Proposal', 'proposal') + '</span></div>' +
      '</div>';
  }

  function renderPopup() {
    const role = currentRole();
    const page = currentPage();
    const reason = actionDisabledReason(role, page);
    const busy = state.phase === 'loading';
    const root = $('#popupRoot');
    if (!root) return;
    root.innerHTML =
      '<div class="popup-header"><div class="popup-brand">' +
        '<img src="assets/logomark-current.svg" alt="" aria-hidden="true" /><img src="assets/wordmark-dark.svg" alt="paperclip" />' +
        '</div><button class="icon-btn" type="button" data-action="toggle-settings" aria-label="Settings" aria-expanded="' + state.settingsOpen + '">⚙</button></div>' +
      '<div class="popup-kicker">Contextual evaluation</div>' +
      roleCard(role) +
      contextStrip(role, page) +
      banners(role, page) +
      '<div class="action-block"><div class="action-label">Primary action</div>' +
        '<button class="btn primary primary-action" type="button" data-action="primary" ' + (reason || busy ? 'disabled aria-disabled="true"' : '') + '>' +
        escapeHtml(busy ? 'Working…' : page.action) + '</button>' +
        (reason ? '<div class="action-reason">' + escapeHtml(reason) + '</div>' : '') +
        (busy ? '<div class="progress"><div class="progress-track"><div class="progress-fill"></div></div>' +
          '<div class="progress-text">Evaluating against the active role and configuration version…</div>' +
          (state.result === 'loading' ? '<button class="btn small" type="button" data-action="complete-now">Complete simulated request</button>' : '') + '</div>' : '') +
        '<div class="secondary-actions"><button class="btn small" type="button" data-action="open-web">Open web workspace</button>' +
        '<button class="btn small" type="button" data-action="toggle-settings">Settings</button></div>' +
      '</div>' +
      resultsCard(role) +
      (state.settingsOpen ? settingsPanel() : '') +
      '<div class="popup-footer"><span>Identity data: not retained by Paperclip.</span><span>Fictional data</span></div>';
  }

  function badgeSet() {
    if (state.result === 'incomplete') {
      return CARDS.map(c => ({ verdict: 'Insufficient Evidence', score: null, confidence: 'Low', note: 'Insufficient evidence across mandatory requirements.' }));
    }
    if (state.result === 'knockout') {
      return [
        { verdict: 'Not Recommended', score: 34, confidence: 'High', note: 'Knockout rule triggered.' },
        { verdict: 'Partial Match', score: 61, confidence: 'Medium', note: 'Core evidence partially supported.' },
        { verdict: 'Insufficient Evidence', score: null, confidence: 'Low', note: 'Too little evidence for a reliable verdict.' }
      ];
    }
    return CARDS.map(c => ({ verdict: c.verdict, score: c.score, confidence: c.confidence, note: c.note }));
  }

  function renderCards(page) {
    const role = currentRole();
    const pageNote = state.badges
      ? 'Results pinned to Configuration v' + (role ? role.version : '—') + ' · not recalculated.'
      : 'No evaluation has been run in this simulated session.';
    return '<div class="page-kicker">' + escapeHtml(page.platform) + ' · ' + escapeHtml(page.label) + '</div>' +
      '<h1 class="page-title">Recruiter search workspace</h1>' +
      '<p class="page-sub">' + escapeHtml(pageNote) + ' Candidate labels are non-identifying.</p>' +
      '<div class="candidate-list">' + CARDS.map((c, index) => {
        const badgeData = badgeSet()[index];
        let badge = '';
        if (state.badges) {
          badge = '<div class="badge-stack"><span class="verdict-badge ' + verdictClass(badgeData.verdict) + '">' +
            escapeHtml(badgeData.verdict) + (badgeData.score !== null ? ' · ' + badgeData.score : '') + '</span>' +
            '<span class="badge-note">' + escapeHtml(badgeData.note) + '</span></div>';
        } else if (state.phase === 'loading' && lastAction === 'cards') {
          badge = '<div class="badge-stack"><span class="verdict-badge insufficient">Processing…</span></div>';
        }
        return '<article class="candidate-card"><div class="candidate-head"><div>' +
          '<div class="candidate-label">' + escapeHtml(c.label) + '</div>' +
          '<div class="candidate-meta">' + escapeHtml(c.designation) + ' · Notice: ' + escapeHtml(c.notice) + '</div>' +
          '</div>' + badge + '</div>' +
          '<div class="candidate-skills">' + c.skills.map(s => '<span class="skill-chip">' + escapeHtml(s) + '</span>').join('') + '</div>' +
          '</article>';
      }).join('') + '</div>';
  }

  function renderProfile(page) {
    const flag = page.cv ? 'Attached CV detected · processed transiently' : 'No attached CV · profile evidence only';
    return '<div class="page-kicker">' + escapeHtml(page.platform) + ' · ' + escapeHtml(page.label) + '</div>' +
      '<h1 class="page-title">Candidate profile</h1>' +
      '<p class="page-sub">Paperclip evaluates structured evidence against the active role. Candidate identity is not retained.</p>' +
      '<div class="profile-card"><span class="evidence-flag">' + escapeHtml(flag) + '</span>' +
      '<div class="profile-row"><div class="k">Display label</div><div>Candidate 01</div>' +
      '<div class="k">Designation</div><div>Backend Engineer · 6 years</div>' +
      '<div class="k">Key skills</div><div>C# / .NET, SQL, production APIs</div>' +
      '<div class="k">Notice period</div><div>25 days</div>' +
      '<div class="k">Evidence source</div><div>' + escapeHtml(page.platform) + ' profile' + (page.cv ? ' + attached CV' : '') + '</div></div></div>';
  }

  function renderFloating(page, role, reason) {
    if (page.kind !== 'profile') return '';
    const disabled = reason ? 'disabled aria-disabled="true"' : '';
    return '<div class="floating-trigger"><button type="button" data-action="audit-profile" ' + disabled + '>' +
      '<img src="assets/logomark-current.svg" alt="" aria-hidden="true" />' + escapeHtml(page.action) + '</button></div>';
  }

  function renderPage() {
    const page = currentPage();
    const role = currentRole();
    const reason = actionDisabledReason(role, page);
    const url = $('#browserUrl');
    const chip = $('#platformChip');
    const stage = $('#pageStage');
    if (url) url.textContent = page.url;
    if (chip) chip.textContent = page.platform;
    if (!stage) return;

    let body;
    if (page.kind === 'cards') body = renderCards(page);
    else if (page.kind === 'profile') body = renderProfile(page);
    else body = '<div class="unsupported"><h1 class="page-title">Page not supported</h1>' +
      '<p>Open a Naukri search page, a Naukri candidate profile, or a LinkedIn Recruiter profile to use Paperclip.</p></div>';
    stage.innerHTML = body + renderFloating(page, role, reason);
  }

  function resultProfile() {
    const versionNote = 'Evaluated against Configuration v3 (published 10 May 2026). This result was not recalculated.';
    const common = { versionNote, identityNote: 'Identity data: not retained by Paperclip.' };
    if (state.result === 'failed' || state.result === 'provider') {
      return Object.assign({}, common, {
        error: true,
        status: 'Failed',
        title: state.result === 'provider' ? 'Evaluation provider unavailable' : 'Evaluation failed',
        message: state.result === 'provider'
          ? 'The evaluation provider was unavailable. No score or verdict was fabricated. Retry after the provider recovers.'
          : 'The evaluation could not be completed. No score or verdict was fabricated.'
      });
    }
    if (state.result === 'incomplete') {
      return Object.assign({}, common, {
        status: 'Completed',
        verdict: 'Insufficient Evidence',
        score: null,
        confidence: 'Low',
        summary: 'Available evidence is too limited to make a reliable assessment. Missing evidence is shown explicitly.',
        mandatory: [
          ['C# / .NET backend development', 'Unknown', 'Missing evidence'],
          ['SQL / relational databases', 'Unknown', 'Missing evidence'],
          ['Production API design', 'Unknown', 'Missing evidence']
        ],
        preferred: [],
        strengths: ['Some backend-related signals'],
        gaps: ['Insufficient evidence across mandatory requirements'],
        knockout: [],
        reasoning: 'Missing evidence is not a confirmed absence. The system cannot responsibly produce a confident match verdict from the available information.'
      });
    }
    if (state.result === 'knockout') {
      return Object.assign({}, common, {
        status: 'Completed',
        verdict: 'Not Recommended',
        score: 34,
        confidence: 'High',
        summary: 'Mandatory backend evidence is not met and a configured knockout rule applies.',
        mandatory: [
          ['C# / .NET backend development', 'Not met', 'Contradicted'],
          ['SQL / relational databases', 'Partially met', 'Partially supported'],
          ['Production API design', 'Missing evidence', 'Missing evidence']
        ],
        preferred: [['PostgreSQL', 'Missing evidence', 'Missing evidence']],
        strengths: ['General software experience'],
        gaps: ['Core .NET backend evidence not demonstrated'],
        knockout: ['Missing core .NET backend evidence'],
        reasoning: 'A configured knockout condition was triggered. The score remains secondary to the knockout rule.'
      });
    }
    return Object.assign({}, common, {
      status: 'Completed',
      verdict: 'Strong Match',
      score: 82,
      confidence: 'High',
      summary: 'Strong backend evidence across C#/.NET and API work. Experience appears relevant. Notice period evidence is available.',
      mandatory: [
        ['C# / .NET backend development', 'Met', 'Supported'],
        ['SQL / relational databases', 'Met', 'Supported'],
        ['Production API design', 'Met', 'Supported']
      ],
      preferred: [
        ['PostgreSQL', 'Partially met', 'Partially supported'],
        ['Distributed systems', 'Missing evidence', 'Missing evidence']
      ],
      strengths: ['Strong .NET backend evidence', 'Relevant API ownership experience'],
      gaps: ['Limited cloud deployment evidence'],
      knockout: [],
      reasoning: 'Mandatory requirements are met with adequate support. Preferred gaps remain, but no knockout condition was triggered.',
      duplicateNote: state.result === 'duplicate' ? 'Duplicate request protected. Existing minimised result shown.' : ''
    });
  }

  function evidenceClass(evidence) {
    const e = (evidence || '').toLowerCase();
    if (e.indexOf('supported') === 0) return 'supported';
    if (e.indexOf('partially') === 0) return 'partial';
    if (e.indexOf('contradicted') !== -1) return 'conflict';
    return 'missing';
  }

  function requirementTable(rows) {
    if (!rows || !rows.length) return '<p class="notice">No requirements to display.</p>';
    return '<table class="audit-table"><thead><tr><th>Requirement</th><th>Result</th><th>Evidence</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + escapeHtml(r[0]) + '</td><td>' + escapeHtml(r[1]) + '</td>' +
        '<td class="evidence ' + evidenceClass(r[2]) + '">' + escapeHtml(r[2]) + '</td></tr>').join('') + '</tbody></table>';
  }

  function renderLoadingModal() {
    return '<div class="audit-body"><p class="page-sub">Evaluating structured evidence against the active role and configuration version…</p>' +
      '<div class="skeleton-line wide"></div><div class="skeleton-line"></div><div class="skeleton-line mid"></div>' +
      '<div class="skeleton-line wide"></div><div class="skeleton-line"></div></div>' +
      '<div class="audit-foot"><span class="privacy-note">Identity data: not retained by Paperclip.</span>' +
      '<button class="btn" type="button" data-action="close-modal">Cancel</button></div>';
  }

  function renderAuditModal() {
    const r = resultProfile();
    const head = '<div class="audit-head"><div><h2>Assessment · Candidate 01</h2>' +
      '<p>' + escapeHtml(r.versionNote) + '</p></div>' + chip(r.status, r.error ? 'error' : 'active') + '</div>';
    let body;
    if (r.error) {
      body = '<div class="audit-body"><div class="banner error"><div><strong>' + escapeHtml(r.title) + '</strong>' +
        '<p>' + escapeHtml(r.message) + '</p></div></div>' +
        '<p class="privacy-note">' + escapeHtml(r.identityNote) + '</p></div>' +
        '<div class="audit-foot"><span class="page-kicker">No fabricated result</span>' +
        '<button class="btn" type="button" data-action="close-modal">Close</button></div>';
    } else {
      body = '<div class="audit-body">' +
        (r.duplicateNote ? '<div class="banner info"><div><strong>Duplicate request protected</strong><p>' + escapeHtml(r.duplicateNote) + '</p></div></div>' : '') +
        '<div class="summary-grid">' +
          '<div class="summary-cell"><div class="k">Verdict</div><div class="v">' + escapeHtml(r.verdict) + '</div></div>' +
          '<div class="summary-cell"><div class="k">Score</div><div class="v' + (r.score === null ? ' muted' : '') + '">' + (r.score === null ? '—' : r.score + ' / 100') + '</div></div>' +
          '<div class="summary-cell"><div class="k">Confidence ' + chip('Proposal', 'proposal') + '</div><div class="v">' + escapeHtml(r.confidence) + '</div></div>' +
        '</div>' +
        '<div class="audit-section"><h3>Executive assessment</h3><p>' + escapeHtml(r.summary) + '</p></div>' +
        (r.knockout.length ? '<div class="audit-section"><h3>Knockout rules</h3><div class="knockout">' + escapeHtml(r.knockout.join('; ')) + '</div></div>' : '') +
        '<div class="two-col"><div class="audit-section"><h3>Mandatory requirements</h3>' + requirementTable(r.mandatory) + '</div>' +
        '<div class="audit-section"><h3>Preferred requirements</h3>' + requirementTable(r.preferred) + '</div></div>' +
        '<div class="two-col"><div class="audit-section"><h3>Strengths</h3><ul class="list">' + r.strengths.map(s => '<li>' + escapeHtml(s) + '</li>').join('') + '</ul></div>' +
        '<div class="audit-section"><h3>Gaps</h3><ul class="list">' + r.gaps.map(s => '<li>' + escapeHtml(s) + '</li>').join('') + '</ul></div></div>' +
        '<div class="audit-section"><h3>Reasoning</h3><p>' + escapeHtml(r.reasoning) + '</p></div>' +
        '<p class="privacy-note">' + escapeHtml(r.identityNote) + ' Missing evidence is not a confirmed absence. Confidence labels are a proposal.</p>' +
        '</div>' +
        '<div class="audit-foot"><button class="btn small" type="button" data-action="copy">Copy assessment</button>' +
        '<div><button class="btn small" type="button" data-action="open-web">Open in web</button> ' +
        '<button class="btn small primary" type="button" data-action="close-modal">Close</button></div></div>';
    }
    return '<div class="modal-backdrop" data-action="modal-backdrop"><div class="audit-modal" role="dialog" aria-modal="true" aria-label="Paperclip assessment">' + head + body + '</div></div>';
  }

  function renderModal() {
    const root = $('#modalRoot');
    if (!root) return;
    if (!state.modal) { root.innerHTML = ''; return; }
    root.innerHTML = state.modal === 'loading' ?
      '<div class="modal-backdrop"><div class="audit-modal" role="dialog" aria-modal="true" aria-label="Paperclip assessment loading">' +
      '<div class="audit-head"><div><h2>Preparing assessment</h2><p>Evaluated against Configuration v3 · published 10 May 2026</p></div>' + chip('Processing', 'paused') + '</div>' +
      renderLoadingModal() + '</div></div>' : renderAuditModal();
  }

  function render() {
    renderPage();
    renderPopup();
    renderModal();
  }

  function syncControls() {
    const map = {
      scenarioAuth: state.auth,
      scenarioRole: state.role,
      scenarioPage: state.page,
      scenarioResult: state.result
    };
    Object.keys(map).forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = map[id];
    });
    const draft = document.getElementById('scenarioDraft');
    if (draft) draft.checked = state.draft;
  }

  function resetSession() {
    if (finishTimer) { window.clearTimeout(finishTimer); finishTimer = null; }
    Object.assign(state, DEFAULT);
    lastAction = null;
    syncControls();
    render();
    announce('Scenario reset.');
  }

  function setScenario(key, value) {
    if (finishTimer) { window.clearTimeout(finishTimer); finishTimer = null; }
    state[key] = value;
    state.phase = 'idle';
    state.badges = false;
    state.modal = null;
    state.notice = '';
    lastAction = null;
    syncControls();
    render();
  }

  function beginAction(kind) {
    const role = currentRole();
    const page = currentPage();
    const reason = actionDisabledReason(role, page);
    if (reason) {
      state.notice = reason;
      render();
      announce(reason);
      return;
    }
    if (finishTimer) { window.clearTimeout(finishTimer); finishTimer = null; }
    lastAction = kind;
    state.phase = 'loading';
    state.badges = false;
    state.notice = '';
    state.modal = kind === 'profile' ? 'loading' : null;
    render();
    announce(kind === 'profile' ? 'Profile audit started.' : 'Card evaluation started.');
    if (state.result !== 'loading') {
      finishTimer = window.setTimeout(finishRequest, 500);
    }
  }

  function finishRequest() {
    if (finishTimer) { window.clearTimeout(finishTimer); finishTimer = null; }
    if (state.phase !== 'loading') return;
    if (state.result === 'loading') {
      render();
      return;
    }
    state.phase = 'result';
    if (lastAction === 'cards') {
      state.badges = state.result !== 'failed' && state.result !== 'provider';
    } else if (lastAction === 'profile') {
      state.modal = 'result';
    }
    render();
    announce('Simulated request completed.');
  }

  function onClick(event) {
    const target = event.target;
    const actionEl = target.closest ? target.closest('[data-action]') : null;
    if (!actionEl) return;
    const action = actionEl.getAttribute('data-action');
    if (action === 'modal-backdrop' && target !== actionEl) return;
    if (action === 'toggle-settings') {
      state.settingsOpen = !state.settingsOpen;
      renderPopup();
      return;
    }
    if (action === 'primary') { beginAction(currentPage().kind === 'profile' ? 'profile' : 'cards'); return; }
    if (action === 'audit-profile') { beginAction('profile'); return; }
    if (action === 'complete-now') {
      if (state.result === 'loading') {
        state.result = 'completed';
        syncControls();
      }
      finishRequest();
      return;
    }
    if (action === 'refresh-context') {
      setScenario('role', 'unpublished');
      state.notice = 'Shared context refreshed. Active role is now Platform Engineer.';
      render();
      announce(state.notice);
      return;
    }
    if (action === 'sign-in' || action === 'retry') {
      state.auth = 'Authenticated';
      state.notice = action === 'retry' ? 'Connection restored in this simulation.' : 'Signed in for this simulation.';
      syncControls();
      render();
      announce(state.notice);
      return;
    }
    if (action === 'open-web') {
      state.notice = 'Would open the Paperclip web workspace.';
      render();
      announce(state.notice);
      return;
    }
    if (action === 'close-modal') {
      state.modal = null;
      renderModal();
      return;
    }
    if (action === 'reset') { resetSession(); return; }
    if (action === 'copy') {
      state.notice = 'Assessment copied to clipboard in this simulation.';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try { navigator.clipboard.writeText('Paperclip simulated assessment'); } catch (e) { /* no-op */ }
      }
      renderPopup();
      announce(state.notice);
    }
  }

  function onChange(event) {
    const id = event.target.id;
    const values = {
      scenarioAuth: 'auth',
      scenarioRole: 'role',
      scenarioPage: 'page',
      scenarioResult: 'result'
    };
    if (values[id]) {
      setScenario(values[id], event.target.value);
      return;
    }
    if (id === 'scenarioDraft') {
      setScenario('draft', !!event.target.checked);
      return;
    }
    if (id === 'resetScenarios') resetSession();
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && state.modal) {
      state.modal = null;
      renderModal();
    }
  }

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', onKeyDown);

  window.PC_EXT = {
    state,
    roles: ROLES,
    pages: PAGES,
    cards: CARDS,
    render,
    setScenario,
    finishRequest,
    reset: resetSession,
    beginAction
  };

  syncControls();
  render();
})();
