/* Paperclip Web Module — mock API seam.
   All domain mutations go through this object so the UI can later be pointed at
   /api/v1 without changing views. No production service is contacted here. */
(function () {
  const data = window.PC_DATA;
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const seed = clone({ roles: data.roles, evaluations: data.evaluations });

  const FIELD_LABELS = {
    title: 'Role title',
    jobDescription: 'Job description',
    mandatory: 'Mandatory requirements',
    preferred: 'Preferred requirements',
    experience: 'Experience requirement',
    noticePeriod: 'Notice period rule',
    strictness: 'Strictness',
    knockoutRules: 'Knockout rules'
  };

  function byId(id) { return data.roles.find(r => r.id === id) || null; }
  function activeRole() { return data.roles.find(r => r.active) || null; }
  function isAssignmentEligible(role) { return !!(role && role.lifecycle === 'Active'); }

  function publishedConfig(role) {
    if (!role) return null;
    const version = (role.versions || []).find(v => v.version === role.latestPublishedVersion);
    return version ? (version.config || role.config) : role.config;
  }

  function clearActiveRole() {
    data.roles.forEach(r => {
      if (r.active) {
        r.active = false;
        r.updatedAt = new Date().toISOString();
      }
    });
  }

  function setActiveRole(roleId) {
    const role = byId(roleId);
    if (!role || role.lifecycle !== 'Active') return false;
    clearActiveRole();
    role.active = true;
    role.updatedAt = new Date().toISOString();
    return true;
  }

  function transitionLifecycle(roleId, action) {
    const role = byId(roleId);
    if (!role) return false;
    if (action === 'activateLifecycle' || action === 'reactivate') {
      if (role.active) clearActiveRole();
      role.lifecycle = 'Active';
    } else if (action === 'restore') {
      if (role.active) clearActiveRole();
      role.lifecycle = 'Draft';
    } else if (action === 'pause' || action === 'archive') {
      role.lifecycle = action === 'pause' ? 'Paused' : 'Archived';
      clearActiveRole();
    } else {
      return false;
    }
    role.updatedAt = new Date().toISOString();
    return true;
  }

  function createRole(config, meta) {
    const id = 'role_new_' + (data.roles.length + 1) + '_' + Date.now().toString(36);
    const payload = clone(config);
    const role = {
      id,
      title: payload.title || 'Untitled role',
      location: (meta && meta.location) || '',
      employmentType: (meta && meta.employmentType) || '',
      lifecycle: 'Draft',
      active: false,
      latestPublishedVersion: 0,
      updatedAt: new Date().toISOString(),
      config: payload,
      versions: [],
      draft: { payload: clone(payload), note: 'Initial draft configuration; not published.' },
      draftChanges: { note: 'Initial draft configuration; not published.' }
    };
    data.roles.push(role);
    return role;
  }

  function saveDraft(roleId, payload) {
    const role = byId(roleId);
    if (!role || !payload) return false;
    role.draft = { payload: clone(payload), note: 'Unpublished edits stored in the demo module.' };
    role.draftChanges = { note: role.draft.note };
    return true;
  }

  function discardDraft(roleId) {
    const role = byId(roleId);
    if (!role) return false;
    role.draft = null;
    role.draftChanges = null;
    return true;
  }

  function publishVersion(roleId, stale, payload) {
    if (stale) return { note: 'Publishing blocked: reload the latest configuration to prevent a silent overwrite.' };
    const role = byId(roleId);
    if (!role) return { note: 'Publishing blocked: role not found.' };

    const proposed = clone(payload || (role.draft && role.draft.payload) || publishedConfig(role) || {});
    const missing = [];
    if (!proposed.title) missing.push('Role title');
    if (!proposed.jobDescription) missing.push('Job description');
    if (!(proposed.mandatory || []).length) missing.push('At least one mandatory requirement');
    if (missing.length) return { note: 'Publishing blocked: ' + missing.join(', ') + ' required.' };

    const before = publishedConfig(role) || {};
    const changed = Object.keys(FIELD_LABELS).filter(k =>
      JSON.stringify(before[k]) !== JSON.stringify(proposed[k])
    ).map(k => FIELD_LABELS[k]);

    if (!changed.length && role.latestPublishedVersion > 0) {
      role.draft = null;
      role.draftChanges = null;
      return { note: 'No changes were found. No new version was created.' };
    }

    const version = role.latestPublishedVersion + 1;
    const snapshot = clone(proposed);
    role.versions.push({
      version,
      publishedAt: new Date().toISOString(),
      author: 'Asha Menon',
      config: snapshot,
      summary: changed.length ? `Updated ${changed.join(', ')}.` : 'Initial role configuration.',
      changes: changed.length ? changed : ['Created role', 'Set initial configuration']
    });
    role.config = clone(snapshot);
    role.title = snapshot.title || role.title;
    role.latestPublishedVersion = version;
    role.draft = null;
    role.draftChanges = null;
    role.updatedAt = new Date().toISOString();
    return { note: `Configuration v${version} was published. Existing evaluations were not recalculated.`, version };
  }

  function reset() {
    data.roles = clone(seed.roles);
    data.evaluations = clone(seed.evaluations);
    return true;
  }

  window.PCWebAPI = {
    data,
    byId,
    activeRole,
    isAssignmentEligible,
    publishedConfig,
    setActiveRole,
    clearActiveRole,
    transitionLifecycle,
    createRole,
    saveDraft,
    discardDraft,
    publishVersion,
    reset,
    SUPPRESSION_MIN: 10
  };
})();
