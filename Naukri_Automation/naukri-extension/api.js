/**
 * Paperclip extension — API seam + working model.
 *
 * ALL domain truth flows through this object. The UI (popup + in-page surfaces)
 * never decides role, configuration version, auth, or evaluation outcomes itself.
 *
 * mode === 'mock': no backend is connected. Responses are fictional and shaped
 * exactly like the /api/v1 contracts in architecture/DATA_AND_API_CONTRACTS.md
 * (§3.2), so swapping in the real client later means replacing the Mock adapter
 * with fetch() calls — no view changes.
 *
 * Real client target (once gates G1-G3 land):
 *   GET  /api/v1/me
 *   GET  /api/v1/active-role        PUT /api/v1/active-role
 *   POST /api/v1/evaluations        (Idempotency-Key required)
 *   POST /api/v1/profile-audits     (Idempotency-Key required)
 *
 * Privacy: this seam only ever accepts the minimised allowlisted payload
 * (platform context, card/audit structure). Forbidden candidate identity fields
 * are rejected with evaluation.invalid_payload. Nothing candidate-identifying is
 * stored, logged, or echoed.
 */
window.PCExtAPI = (function () {
  'use strict';

  const MODE = 'mock'; // 'mock' | 'live' — flip when api-client.js exists

  // ---------------------------------------------------------------- seed data
  const SEED = {
    user: { displayName: 'Asha Menon', org: { name: 'Northstar Recruiting' }, permissions: ['evaluate', 'view_history'] },
    role: {
      id: 'role_backend',
      title: 'Senior Backend Engineer',
      location: 'Bengaluru',
      employmentType: 'Full-time',
      lifecycle: 'Active'
    },
    altRole: {
      id: 'role_platform',
      title: 'Platform Engineer',
      location: 'Remote (India)',
      employmentType: 'Full-time',
      lifecycle: 'Active'
    },
    config: { version: 3, publishedAt: '2026-05-10T09:00:00Z' },
    cardResults: [
      { verdict: 'Strong Match', score: 82, confidence: 'High', status: 'Completed' },
      { verdict: 'Partial Match', score: 61, confidence: 'Medium', status: 'Completed' },
      { verdict: 'Insufficient Evidence', score: null, confidence: 'Low', status: 'Completed' }
    ],
    audit: {
      verdict: 'Strong Match', score: 82, confidence: 'High', status: 'Completed',
      summary: 'Strong backend evidence across C#/.NET and API work. Experience appears relevant. Notice period evidence is available.',
      mandatory: [
        { req: 'C# / .NET backend development', result: 'Met', evidence: 'Supported' },
        { req: 'SQL / relational databases', result: 'Met', evidence: 'Supported' },
        { req: 'Production API design', result: 'Met', evidence: 'Supported' }
      ],
      preferred: [
        { req: 'PostgreSQL', result: 'Partially met', evidence: 'Partially supported' },
        { req: 'Distributed systems', result: 'Missing evidence', evidence: 'Missing evidence' }
      ],
      strengths: ['Strong .NET backend evidence', 'Relevant API ownership experience'],
      gaps: ['Limited cloud deployment evidence'],
      knockout: [],
      reasoning: 'Mandatory requirements are met with adequate support. Preferred gaps remain, but no knockout condition was triggered.'
    },
    incompleteAudit: {
      verdict: 'Insufficient Evidence', score: null, confidence: 'Low', status: 'Completed',
      summary: 'Available evidence is too limited to make a reliable assessment. Missing evidence is shown explicitly.',
      mandatory: [
        { req: 'C# / .NET backend development', result: 'Unknown', evidence: 'Missing evidence' },
        { req: 'SQL / relational databases', result: 'Unknown', evidence: 'Missing evidence' },
        { req: 'Production API design', result: 'Unknown', evidence: 'Missing evidence' }
      ],
      preferred: [],
      strengths: ['Some backend-related signals'],
      gaps: ['Insufficient evidence across mandatory requirements'],
      knockout: [],
      reasoning: 'Missing evidence is not a confirmed absence. The system cannot responsibly produce a confident match verdict from the available information.'
    }
  };

  // ------------------------------------------------------------ mutable state
  const state = {
    auth: 'Authenticated',            // Authenticated | Expired | Unauthenticated | Unavailable
    roleScenario: 'loaded',           // loaded | none | switched | unpublished | unusable
    failure: null,                    // null | 'provider' | 'failed' | 'incomplete'
    assignmentVersion: 1,
    idempotency: Object.create(null), // key -> response (duplicate protection)
    lastContext: null
  };

  function resetState() {
    state.auth = 'Authenticated';
    state.roleScenario = 'loaded';
    state.failure = null;
    state.assignmentVersion = 1;
    state.idempotency = Object.create(null);
    state.lastContext = null;
  }

  // -------------------------------------------------------------- error shape
  function apiError(code, detail) {
    const err = new Error(detail || code);
    err.code = code;
    err.detail = detail || '';
    return err;
  }

  const AUTH_ERRORS = {
    Expired: 'auth.expired',
    Unauthenticated: 'auth.unauthenticated',
    Unavailable: 'auth.unavailable'
  };

  function requireAuth() {
    if (state.auth !== 'Authenticated') {
      throw apiError(AUTH_ERRORS[state.auth] || 'auth.unavailable');
    }
  }

  function currentRole() {
    switch (state.roleScenario) {
      case 'none': return { role: null, config: null, stale: false };
      case 'unpublished': return { role: SEED.altRole, config: null, stale: false };
      case 'unusable': return { role: Object.assign({}, SEED.role, { lifecycle: 'Paused' }), config: SEED.config, stale: false };
      case 'switched': return { role: SEED.role, config: SEED.config, stale: true };
      default: return { role: SEED.role, config: SEED.config, stale: false };
    }
  }

  function requireUsableRole() {
    const ctx = currentRole();
    if (!ctx.stale && !ctx.role) throw apiError('role.none', 'No active role is selected.');
    if (ctx.stale) throw apiError('role.switched', 'The active role changed elsewhere. Refresh shared context.');
    if (ctx.role.lifecycle !== 'Active') throw apiError('role.unusable', 'The active role cannot be used for evaluation.');
    if (!ctx.config) throw apiError('config.missing', 'No published configuration version.');
    return ctx;
  }

  // --------------------------------------------------------- payload minimsation
  const FORBIDDEN = ['name', 'email', 'phone', 'photo', 'profileUrl', 'profileURL',
    'platformCandidateId', 'cvText', 'resumeText', 'profileText'];

  function assertMinimised(payload) {
    const walk = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach(k => {
        if (FORBIDDEN.indexOf(k) !== -1) throw apiError('evaluation.invalid_payload', 'Forbidden field: ' + k);
        walk(obj[k]);
      });
    };
    walk(payload);
  }

  function uuid() {
    return 'req_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  // -------------------------------------------------------------- mock adapter
  const Mock = {
    me() {
      requireAuth();
      return {
        user: { displayName: SEED.user.displayName },
        org: { name: SEED.user.org.name },
        permissions: SEED.user.permissions.slice()
      };
    },

    activeRole() {
      requireAuth();
      const ctx = currentRole();
      return {
        assignmentVersion: state.assignmentVersion,
        role: ctx.role ? Object.assign({}, ctx.role) : null,
        config: ctx.config ? Object.assign({}, ctx.config) : null,
        stale: ctx.stale
      };
    },

    refreshContext() {
      requireAuth();
      if (state.roleScenario === 'switched') state.roleScenario = 'loaded';
      state.assignmentVersion += 1;
      return Mock.activeRole();
    },

    evaluateCards(req) {
      requireAuth();
      const ctx = requireUsableRole();
      assertMinimised(req);

      const key = req.idempotencyKey;
      if (key && state.idempotency[key]) {
        return Object.assign({}, state.idempotency[key], { duplicate: true });
      }
      if (state.failure === 'provider') throw apiError('provider.unavailable', 'The evaluation provider was unavailable.');
      if (state.failure === 'failed') {
        const failed = { requestId: uuid(), status: 'Failed', results: [], configVersion: ctx.config.version, pinned: true };
        if (key) state.idempotency[key] = failed;
        return failed;
      }

      const n = Math.max(1, req.cardCount || 1);
      const results = [];
      for (let i = 0; i < n; i++) {
        const seed = state.failure === 'incomplete'
          ? { verdict: 'Insufficient Evidence', score: null, confidence: 'Low', status: 'Completed' }
          : SEED.cardResults[i % SEED.cardResults.length];
        results.push(Object.assign({ index: i }, seed));
      }
      const response = {
        requestId: uuid(),
        status: 'Completed',
        results: results,
        configVersion: ctx.config.version,
        pinned: true
      };
      if (key) state.idempotency[key] = response;
      return response;
    },

    profileAudit(req) {
      requireAuth();
      const ctx = requireUsableRole();
      assertMinimised(req);

      const key = req.idempotencyKey;
      if (key && state.idempotency[key]) {
        return Object.assign({}, state.idempotency[key], { duplicate: true });
      }
      if (state.failure === 'provider') throw apiError('provider.unavailable', 'The evaluation provider was unavailable.');
      if (state.failure === 'failed') throw apiError('eval.failed', 'The evaluation could not be completed.');

      const base = state.failure === 'incomplete' ? SEED.incompleteAudit : SEED.audit;
      const response = Object.assign({}, base, {
        requestId: uuid(),
        configVersion: ctx.config.version,
        publishedAt: ctx.config.publishedAt,
        pinned: true,
        identityRetained: false
      });
      if (key) state.idempotency[key] = response;
      return response;
    }
  };

  // ------------------------------------------------------------------ public
  const api = {
    mode: MODE,
    states: {
      auth: ['Authenticated', 'Expired', 'Unauthenticated', 'Unavailable'],
      role: ['loaded', 'none', 'switched', 'unpublished', 'unusable'],
      failure: [null, 'provider', 'failed', 'incomplete']
    },
    me: () => Promise.resolve().then(Mock.me),
    activeRole: () => Promise.resolve().then(Mock.activeRole),
    refreshContext: () => Promise.resolve().then(Mock.refreshContext),
    evaluateCards: (req) => Promise.resolve().then(() => Mock.evaluateCards(req || {})),
    profileAudit: (req) => Promise.resolve().then(() => Mock.profileAudit(req || {})),

    /**
     * TEST/HARNESS ONLY. The production UI never calls this; it exists so the
     * regression suite and the local harness can drive auth/role/failure states.
     */
    __test: {
      state: state,
      reset: resetState,
      setAuth(v) { state.auth = v; },
      setRoleScenario(v) { state.roleScenario = v; },
      setFailure(v) { state.failure = v; },
      bumpAssignment() { state.assignmentVersion += 1; },
      seed: SEED
    }
  };

  return api;
})();
