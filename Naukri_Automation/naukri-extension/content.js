/**
 * Paperclip — In-page content script (Naukri / LinkedIn Recruiter)
 * ---------------------------------------------------------------------------
 * Injected surfaces (extension-design/03_IN_PAGE_UI_SPEC.md):
 *   1. Card badge        — canonical verdict + score on evaluated candidate cards
 *   2. Floating trigger  — context-aware entry point on supported profile pages
 *   3. Audit modal       — loading / completed / failed / provider-unavailable /
 *                          incomplete / auth-required / no-active-role (+ setup
 *                          blocker and role-switch-elsewhere states)
 *
 * Working model (extension-design/01_EXTENSION_EXPERIENCE_ARCHITECTURE.md §3-4):
 *   ALL domain truth flows through window.PCExtAPI (api.js): authentication,
 *   global active role, configuration version, evaluation execution. This script
 *   never decides a verdict, never computes a score, never owns a local job
 *   description, and never holds an AI provider key (the key is server-side).
 *
 * Copy (extension-design/04_STATES_AND_COPY.md): state names and user-facing
 * strings are taken verbatim from the COPY table below.
 *
 * Privacy: payloads sent to PCExtAPI are limited to platform context and
 * non-identifying structure —
 *   evaluateCards: { idempotencyKey, platform, cardCount }
 *   profileAudit : { idempotencyKey, platform, hasAttachedCv }
 * Nothing identity-bearing (name / email / phone / photo / profile URL /
 * platform candidate ID / raw CV or profile text) is sent, rendered, stored,
 * or logged. Scraping helpers read page text transiently for local structure
 * detection only.
 */

(function () {
  'use strict';

  // Child frames (e.g. the Naukri cv-iframe) never mount UI or listeners.
  if (window !== window.top) return;

  // ============================================================
  // SECTION 0 — CONSTANTS, CANONICAL COPY, SMALL UTILITIES
  // ============================================================

  /**
   * Web workspace origin. Open decision D9 (hosting/origins) is still open;
   * localhost is the configured development web app.
   */
  const WEB_WORKSPACE_URL = 'http://127.0.0.1:4177/#/';

  /** Canonical verdicts only (04 §4 — Confirmed). 'Failed' is a status, not a verdict. */
  const VERDICTS = ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence'];

  /** Verdict -> design-token modifier used by badge/summary chips. */
  const VERDICT_MODIFIER = {
    'Strong Match': 'strong',
    'Match': 'match',
    'Partial Match': 'partial',
    'Not Recommended': 'notrec',
    'Insufficient Evidence': 'insufficient'
  };

  /** Error codes the API seam can reject with (api.js). */
  const KNOWN_CODES = [
    'auth.expired', 'auth.unauthenticated', 'auth.unavailable',
    'role.none', 'role.switched', 'role.unusable',
    'config.missing',
    'provider.unavailable',
    'eval.failed', 'evaluation.invalid_payload'
  ];

  const BLOCKER_CODES = ['auth.expired', 'auth.unauthenticated', 'auth.unavailable',
    'role.none', 'role.switched', 'role.unusable', 'config.missing'];

  /**
   * Exact user-facing copy from extension-design/04_STATES_AND_COPY.md.
   * Values are used verbatim; {Role} / {N} / {missingFields} are filled by fmt().
   */
  const COPY = {
    // --- 3.1 global / action copy ---------------------------------------
    appName: 'Paperclip',
    appTagline: 'Hiring-decision intelligence',
    actionSignIn: 'Sign in',
    actionRetry: 'Retry',
    actionRefreshSharedContext: 'Refresh shared context',
    actionOpenWebApp: 'Open web app',
    actionManageRoleInWeb: 'Manage role in web app',
    actionEvaluateVisibleCandidates: 'Evaluate visible candidates',
    actionRunProfileAudit: 'Run profile audit',
    actionViewDetails: 'View details',
    actionClose: 'Close',
    actionCancel: 'Cancel',
    labelGlobalActiveRole: 'Global active role',
    labelConfigurationVersion: 'Configuration v{N}',
    labelNoScoreOrVerdictFabricated: 'No score or verdict was fabricated.',
    labelFinalDecision: 'The recruiter makes the final decision.',
    labelNotRecalculated: 'This result was not recalculated.',

    // --- 3.2 status copy -------------------------------------------------
    authExpired: 'Your session expired. Sign in again to continue.',
    authUnauthenticated: 'Sign in to Paperclip to evaluate candidates against your global active role.',
    authUnavailable: "Paperclip can't verify your sign-in right now. Try again.",
    roleNone: 'No active role is selected. Create or activate a role in the web app.',
    roleUnusable: "The active role can't be used for evaluation right now.",
    roleSwitchedElsewhere: 'Your active role changed elsewhere. Refresh shared context before evaluating.',
    roleLoading: 'Loading active role...',
    configMissingPublished: 'This role has no published configuration version. Publish a configuration in the web app before evaluating.',
    configConflict: 'The role configuration changed. Refresh shared context and try again.',
    configUnknown: 'Configuration version unavailable.',
    platformUnsupported: "This page isn't supported for Paperclip evaluation.",
    platformUnknown: "Paperclip couldn't identify this page.",
    platformNaukri: 'Naukri — supported',
    platformLinkedin: 'LinkedIn Recruiter — supported',
    evalProcessing: 'Evaluating against {Role} — v{N}...',
    evalFailed: 'Evaluation failed. No score or verdict was fabricated.',
    auditProcessing: 'Running profile audit against {Role} — v{N}...',
    auditFailed: 'Profile audit failed. No score or verdict was fabricated.',
    dataIncomplete: 'Some required candidate information is missing: {missingFields}.',
    dataIncompleteEvaluation: "There isn't enough candidate information to run this evaluation.",
    dataIncompleteProfile: "There isn't enough profile information to run this audit.",
    providerUnavailable: 'The evaluation service is unavailable right now. No score or verdict was fabricated.',
    providerRateLimited: 'Too many requests right now. Wait a moment and try again.',
    providerTimeout: 'The evaluation took too long to complete. No score or verdict was fabricated.',

    // --- 3.3 evidence copy ----------------------------------------------
    evidenceSupported: 'Supported',
    evidencePartiallySupported: 'Partially supported',
    evidenceMissing: 'Missing evidence',
    evidenceContradicted: 'Contradicted',
    evidenceMissingNote: 'No supporting evidence found in the available input. This is not a confirmed absence.',
    evidenceInsufficient: 'Insufficient evidence',
    evidenceUnknown: 'Unknown',

    // --- evaluation (candidate card) states (04 §2.5) --------------------
    evalIdle: 'Ready to evaluate visible candidates.',
    evalRequested: 'Evaluation requested...',
    evalCompleted: 'Evaluation complete.',
    evalCancelled: 'Evaluation cancelled.',

    // --- profile audit states (04 §2.6) ----------------------------------
    auditIdle: 'Ready to run profile audit.',
    auditRequested: 'Profile audit requested...',
    auditCompleted: 'Profile audit complete.',

    // --- role-switch elsewhere (04 §2.7) ---------------------------------
    staleBanner: 'Your active role changed elsewhere. Refresh shared context before evaluating.',
    refreshingContext: 'Refreshing shared context...',
    refreshFailed: "Couldn't refresh shared context.",

    // --- duplicate / idempotency (04 §2.10) ------------------------------
    duplicateInFlight: 'Evaluation is already in progress.',
    duplicateConflict: 'This request is out of date. Refresh shared context and try again.',

    // --- role lifecycle (04 §2.11) ---------------------------------------
    rolePaused: 'The active role was paused. Select or activate another role in the web app.',
    roleArchived: 'The active role was archived. Existing evaluation history is preserved in the web app.',
    roleDraft: "Draft roles can't be used for evaluation.",

    // --- 03 §9 in-modal strings ------------------------------------------
    usesGlobalActiveRole: 'This evaluation uses your global active role.',
    evaluatedAgainstConfig: 'Evaluated against Configuration v{N}.',
    missingNotFailed: 'Missing evidence is not the same as a failed requirement.',
    recruiterDecision: 'Paperclip provides hiring-decision intelligence. The recruiter makes the final decision.',

    // --- privacy lines (required in completed modal) ----------------------
    privacyIdentity: 'Identity data: not retained by Paperclip.',
    privacyMissingEvidence: 'Missing evidence is not a confirmed absence.',

    // --- surface labels ---------------------------------------------------
    // Ready label is `Paperclip` per 03 §4.2 (click opens the audit modal);
    // blocked states use the "Paperclip — …" forms from the same table.
    triggerReadyNaukri: 'Paperclip',
    triggerReadyLinkedin: 'Paperclip',
    triggerAuth: 'Paperclip — Sign in',
    triggerNoRole: 'Paperclip — Set active role',
    badgeTooltip: 'View Paperclip evaluation',
    badgeEvaluating: 'Evaluating...',
    badgeSetupRequired: 'Setup required',
    badgeFailedStatus: 'Failed',
    modalTitleAudit: 'Paperclip profile audit',
    modalTitleEvaluation: 'Paperclip evaluation',
    seamMissing: 'Paperclip could not initialise',
    seamMissingDetail: 'The Paperclip extension context could not be loaded on this page.',
    openInWeb: 'Open web app',
    copyAssessment: 'Copy assessment',
    copiedToClipboard: 'Copied',
    loadingSteps: ['Collecting candidate information', 'Evaluating against active role', 'Preparing result'],
    closeWindowNote: 'You can close this window; evaluation may still complete.',
    confidenceLabel: 'Confidence',
    proposalTag: 'Proposal',
    proposalTagTitle: 'Confidence scale High / Medium / Low / Unknown — proposal',
    none: 'None'
  };

  /** Fill {placeholders} in a copy string. */
  function fmt(template, vars) {
    return String(template).replace(/\{(\w+)\}/g, function (m, key) {
      return Object.prototype.hasOwnProperty.call(vars || {}, key) ? String(vars[key]) : m;
    });
  }

  /** Escape untrusted (page/backend) text before it reaches innerHTML. */
  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** One idempotency key per user-initiated action (01 §4.2). */
  function newIdempotencyKey() {
    try {
      if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    } catch (e) { /* fall through */ }
    return 'pc_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
  }

  /** Normalise a rejected value to a known error code. */
  function errCode(err, fallback) {
    if (err && typeof err === 'object' && err.code) return String(err.code);
    if (typeof err === 'string' && KNOWN_CODES.indexOf(err) !== -1) return err;
    if (err && typeof err.message === 'string' && KNOWN_CODES.indexOf(err.message) !== -1) return err.message;
    return fallback || 'eval.failed';
  }

  /**
   * Defence in depth: refuse to send anything identity-bearing through the
   * seam (matches the backend allowlist in api.js / 01 §4.2).
   */
  const FORBIDDEN_PAYLOAD_FIELDS = [
    'name', 'fullName', 'email', 'phone', 'photo', 'profileUrl', 'profileURL', 'url',
    'candidateId', 'platformCandidateId', 'cid', 'cvText', 'resumeText', 'profileText',
    'snippet', 'designation', 'location', 'salary', 'jobDescription'
  ];

  function assertMinimised(payload) {
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      Object.keys(node).forEach(function (key) {
        if (FORBIDDEN_PAYLOAD_FIELDS.indexOf(key) !== -1) {
          var err = new Error('Forbidden field: ' + key);
          err.code = 'evaluation.invalid_payload';
          throw err;
        }
        walk(node[key]);
      });
    })(payload);
    return payload;
  }

  // ============================================================
  // SECTION 1 — PAGE / PLATFORM DETECTION (local + deterministic)
  // ============================================================

  const CARD_SELECTORS = [
    '.tuple[data-tuple-id]',
    '.tuple',
    '[data-tuple-id]',
    '.srp-tuple',
    '.resdex-tuple',
    '.tuple-box',
    '.candidate-card',
    'article.jobTuple',
    'div[class*="tuple"]',
    'div[class*="candidate-card"]'
  ];

  function cleanText(text) {
    return text ? text.replace(/\s+/g, ' ').trim() : '';
  }

  /** Text of an element; prefers layout text, falls back to DOM text. */
  function elementText(el) {
    if (!el) return '';
    return cleanText(el.innerText || el.textContent || '');
  }

  function getCandidateCardElements() {
    let elements = [];
    for (const selector of CARD_SELECTORS) {
      const found = Array.from(document.querySelectorAll(selector));
      if (found.length > 0) {
        elements = found.filter(el => !found.some(parent => parent !== el && parent.contains(el)));
        if (elements.length > 0) break;
      }
    }
    return elements;
  }

  function isLinkedInPlatform() {
    return window.location.hostname.includes('linkedin.com');
  }

  function isCandidateProfilePage() {
    if (isLinkedInPlatform()) {
      return !!(
        window.location.pathname.includes('/talent/') ||
        window.location.pathname.includes('/recruiter/') ||
        window.location.pathname.includes('/in/') ||
        document.querySelector('.profile-topcard, .profile-body, [data-live-test-component*="topcard"], [data-live-test-component*="profile"], .artdeco-entity-lockup, #profile-content, .talent-profile-view, .candidate-drawer, .core-rail')
      );
    }
    return !!(
      document.querySelector('.profile-container, .cand-details, #candidate-details, .resdex-profile, .resume-container, .full-profile-view, [data-page-type="candidate-profile"]') ||
      (document.querySelector('.work-experience, .experience-sec, [class*="experience"]') && !document.querySelector('.tuple'))
    );
  }

  function hasAttachedResumeOnPage() {
    const iframe = document.getElementById('cv-iframe') ||
      document.querySelector('iframe[title*="Attached CV" i], iframe[id*="cv" i], iframe[src*="resume" i], iframe[src*="preview" i], iframe[title*="resume" i]');
    if (iframe) return true;
    const direct = document.querySelector('.textLayer, .pdfViewer, #viewerContainer, .resume-container, [class*="resume-preview"], [class*="cv-viewer"], [data-live-test-component="resume-viewer"], .resume-viewer');
    if (direct) return true;
    return false;
  }

  /**
   * Page kinds:
   *   'profile'     — supported profile surface (floating trigger mounts here)
   *   'cards'       — supported Naukri search surface (popup-driven evaluation)
   *   'unknown'     — supported host, detection failed
   *   'unsupported' — not a supported evaluation surface
   */
  function detectPageKind() {
    if (isCandidateProfilePage()) return 'profile';
    if (resolvePlatform() === 'naukri' && getCandidateCardElements().length > 0) return 'cards';
    if (isLinkedInPlatform() || window.location.hostname.includes('naukri.com')) return 'unknown';
    return 'unsupported';
  }

  function resolvePlatform() {
    return isLinkedInPlatform() ? 'linkedin' : 'naukri';
  }

  function auditLabel() {
    return isLinkedInPlatform() ? COPY.triggerReadyLinkedin : COPY.triggerReadyNaukri;
  }

  /** Requested platform for an audit: 'auto' | 'naukri' | 'linkedin'. */
  function normalisePlatform(requested) {
    if (requested === 'naukri' || requested === 'linkedin') return requested;
    return resolvePlatform();
  }

  // ============================================================
  // SECTION 2 — SCRAPING / EXTRACTION HELPERS (preserved; transient use only)
  //   These read page text for local structure detection. Their output is NOT
  //   sent to PCExtAPI and is never rendered or stored by this script.
  // ============================================================

  function extractCandidateCardData(card, index) {
    const candidateId =
      card.getAttribute('data-tuple-id') ||
      card.getAttribute('data-cid') ||
      card.getAttribute('data-candidate-id') ||
      card.getAttribute('id') ||
      `cand_${index}_${Date.now()}`;

    card.setAttribute('data-naukri-ai-id', candidateId);

    const titleEl = card.querySelector('.title, .designation, [class*="designation"], .subTitle, [class*="title"], h2, h3, a.subTitle');
    const designation = cleanText(titleEl ? titleEl.innerText : 'Candidate');

    const expEl = card.querySelector('.exp, [class*="exp"], [title*="Yrs"], li[class*="experience"], span[class*="experience"]');
    let totalExperience = cleanText(expEl ? expEl.innerText : '');
    if (!totalExperience) {
      const expMatch = card.innerText.match(/\b\d+(\.\d+)?\s*(?:to\s*\d+(\.\d+)?)?\s*(?:Yrs|Years|yr|yrs)\b/i);
      totalExperience = expMatch ? expMatch[0] : 'Experience not specified';
    }

    const skillElements = card.querySelectorAll('.tags-gt, .tags, [class*="skill"], [class*="tag"], ul.tags li, span.tag, .skill-badge');
    const skillsSet = new Set();
    skillElements.forEach(el => {
      const skill = cleanText(el.innerText);
      if (skill && skill.length < 50) {
        skill.split(/[,|•]/).forEach(s => {
          const trimmed = cleanText(s);
          if (trimmed) skillsSet.add(trimmed);
        });
      }
    });

    let noticePeriod = 'Not specified';
    const noticeEl = card.querySelector(
      '[class*="notice"], [class*="Notice"], .notice-period, [title*="Notice"], [title*="notice"], [data-notice], [class*="availability"], [title*="Availability"]'
    );
    if (noticeEl) {
      const rawNoticeText = cleanText(noticeEl.innerText);
      const parsedMatch = rawNoticeText.match(/(?:notice\s*period|notice|availability)\s*[:\-–]?\s*(\b\d+\s*(?:days?|months?|mths?)\b|immediate(?:ly)?|serving\s*notice)/i);
      noticePeriod = parsedMatch ? cleanText(parsedMatch[1]) : (rawNoticeText || 'Not specified');
    } else {
      const strictNoticeMatch = card.innerText.match(/(?:notice\s*period|notice|available\s*(?:to\s*join\s*)?(?:in|within)?|availability)\s*[:\-–]?\s*(\b\d+\s*(?:days?|months?|mths?)\b|immediate(?:ly)?|serving\s*notice)/i);
      if (strictNoticeMatch) {
        noticePeriod = cleanText(strictNoticeMatch[1]);
      } else {
        const explicitServingMatch = card.innerText.match(/\b(serving\s*notice|immediate\s*joiner|immediate\s*availability)\b/i);
        noticePeriod = explicitServingMatch ? cleanText(explicitServingMatch[0]) : 'Not specified';
      }
    }

    const locEl = card.querySelector('.loc, [class*="loc"], [title*="Location"], li[class*="location"], span[class*="location"]');
    let location = cleanText(locEl ? locEl.innerText : '');
    if (!location) {
      const locMatch = card.innerText.match(/(?:Bengaluru|Bangalore|Hyderabad|Pune|Mumbai|Delhi|Noida|Gurgaon|Chennai|Remote|Hybrid)/i);
      location = locMatch ? locMatch[0] : 'Location not specified';
    }

    const salaryEl = card.querySelector('.salary, [class*="salary"], [title*="PA"], [class*="ctc"], span[class*="salary"]');
    let annualSalary = cleanText(salaryEl ? salaryEl.innerText : '');
    if (!annualSalary) {
      const salaryMatch = card.innerText.match(/\b\d+(\.\d+)?\s*(?:-\s*\d+(\.\d+)?)?\s*(?:Lakhs?|Lacs?|Cr|PA|INR|₹)\b/i);
      annualSalary = salaryMatch ? salaryMatch[0] : 'Not disclosed';
    }

    const snippetEl = card.querySelector('.snippet, [class*="summary"], [class*="desc"], .job-desc, p');
    const snippet = cleanText(snippetEl ? snippetEl.innerText : card.innerText.slice(0, 300));

    return {
      candidateId,
      designation,
      totalExperience,
      keySkills: Array.from(skillsSet),
      noticePeriod,
      location,
      annualSalary,
      snippet
    };
  }

  function scrapeAllCandidateCards() {
    const cardElements = getCandidateCardElements();
    const candidates = cardElements.map((card, idx) => extractCandidateCardData(card, idx));
    return { count: candidates.length, candidates };
  }

  const EXCLUDED_SIDEBAR_SELECTORS = [
    'aside',
    '.sidebar',
    '[class*="sidebar"]',
    '[class*="Sidebar"]',
    '.right-panel',
    '.right-section',
    '.right-rail',
    '.right-container',
    '.right-col',
    '.right-column',
    '[class*="rightPanel"]',
    '[class*="rightSection"]',
    '[class*="rightRail"]',
    '[class*="rightContainer"]',
    '[class*="right-panel"]',
    '[class*="right-section"]',
    '[class*="right-rail"]',
    '[class*="right-container"]',
    '[class*="similar"]',
    '[class*="Similar"]',
    '[id*="similar"]',
    '[id*="Similar"]',
    '[class*="recommend"]',
    '[class*="Recommend"]',
    '[id*="recommend"]',
    '[class*="suggest"]',
    '[class*="Suggest"]',
    '[class*="other-candidate"]',
    '[class*="otherCandidate"]',
    '[class*="other-cand"]',
    '[class*="related-candidate"]',
    '[class*="related-cand"]',
    '.srp-tuple',
    '.resdex-tuple',
    '.tuple-box',
    '#pc-audit-modal',
    '.pc-modal-overlay',
    '#pc-trigger',
    '.pc-page-note',
    '#pc-context-banner'
  ];

  function isInsideExcludedSidebar(el) {
    if (!el || el === document.body || el === document.documentElement) return false;
    for (const sel of EXCLUDED_SIDEBAR_SELECTORS) {
      try {
        if (el.matches && el.matches(sel)) return true;
        if (el.closest && el.closest(sel)) return true;
      } catch (e) { /* unsupported selector — ignore */ }
    }
    return false;
  }

  function getPrimaryCandidateContainer() {
    const candidateContainerSelectors = [
      // LinkedIn Recruiter & Profile Containers
      '[data-live-test-component="profile-body"]',
      '[data-live-test-component="profile-container"]',
      '.profile-body',
      '.profile-topcard',
      '.artdeco-card',
      '#profile-content',
      '.talent-profile-view',
      '.candidate-drawer',
      '.core-rail',
      // Naukri Containers
      '#candidate-details',
      '.cand-details',
      '.resdex-profile',
      '.full-profile-view',
      '.resume-container',
      '[data-page-type="candidate-profile"]',
      '.left-container',
      '.profile-left',
      '[class*="profile-left"]',
      '[class*="profileLeft"]',
      '[class*="cand-details-main"]',
      '[class*="profile-main"]',
      '[class*="profileMain"]',
      '.profile-container',
      'main',
      'article'
    ];

    for (const sel of candidateContainerSelectors) {
      const candidates = Array.from(document.querySelectorAll(sel));
      for (const el of candidates) {
        if (!isInsideExcludedSidebar(el)) return el;
      }
    }
    return document.body;
  }

  /**
   * Extracts text directly from the attached CV viewer or iframe
   * (e.g. cv-iframe on Naukri). Transient only — never persisted or sent.
   */
  function extractAttachedCvText() {
    const cvIframe = document.getElementById('cv-iframe') ||
      document.querySelector('iframe[title*="Attached CV" i], iframe[id*="cv" i], iframe[src*="resume" i], iframe[src*="preview" i]');

    if (cvIframe) {
      try {
        const iframeDoc = cvIframe.contentDocument || (cvIframe.contentWindow && cvIframe.contentWindow.document);
        if (iframeDoc && iframeDoc.body) {
          const spans = Array.from(iframeDoc.querySelectorAll('span, p, div, li'));
          let text = '';
          if (spans.length > 5) {
            text = cleanText(iframeDoc.body.innerText || iframeDoc.body.textContent || '');
          } else {
            text = cleanText(iframeDoc.body.textContent || iframeDoc.body.innerText || '');
          }
          if (text && text.length > 40) return text;
        }
      } catch (err) {
        // cross-origin frame: no access, no data
      }
    }

    const directViewer = document.querySelector('.textLayer, .pdfViewer, #viewerContainer, .resume-container, [class*="resume-preview"], [class*="cv-viewer"], [data-live-test-component="resume-viewer"], .resume-viewer');
    if (directViewer) {
      const text = cleanText(directViewer.innerText || directViewer.textContent || '');
      if (text && text.length > 50) return text;
    }

    return '';
  }

  function scrapeDetailedCandidateProfile() {
    const primaryContainer = getPrimaryCandidateContainer();

    const candidateId = (primaryContainer.querySelector('[data-candidate-id], [data-cid]') || {}).getAttribute ?
      (primaryContainer.querySelector('[data-candidate-id], [data-cid]').getAttribute('data-candidate-id') ||
        primaryContainer.querySelector('[data-candidate-id], [data-cid]').getAttribute('data-cid') || '') :
      (primaryContainer.id || `cand_profile_${Date.now()}`);

    // Candidate Name
    const nameCandidateEls = Array.from(primaryContainer.querySelectorAll(
      '.cand-name, .user-name, .name, [class*="candidate-name"], [class*="candName"], .topcard-condensed__title, .artdeco-entity-lockup__title, .profile-topcard-person-details__name, h1.text-heading-xlarge, [data-control-name="topcard_name"], h1, .profile-name'
    )).filter(el => !isInsideExcludedSidebar(el));
    const fullName = cleanText(nameCandidateEls.length > 0 ? nameCandidateEls[0].innerText : 'Candidate');

    // Current Designation
    const desigCandidateEls = Array.from(primaryContainer.querySelectorAll(
      '.designation, [class*="designation"], .current-role, .subTitle, .topcard__headline, .profile-topcard-person-details__headline, .artdeco-entity-lockup__subtitle, .text-body-medium, h2, h3'
    )).filter(el => !isInsideExcludedSidebar(el));
    const currentDesignation = cleanText(desigCandidateEls.length > 0 ? desigCandidateEls[0].innerText : 'Current Role');

    // Total Experience
    const expCandidateEls = Array.from(primaryContainer.querySelectorAll('.exp, [class*="exp"], [class*="experience"], [title*="Yrs"]'))
      .filter(el => !isInsideExcludedSidebar(el));
    let totalExperience = cleanText(expCandidateEls.length > 0 ? expCandidateEls[0].innerText : '');
    if (!totalExperience) {
      const expMatch = primaryContainer.innerText.match(/\b\d+(\.\d+)?\s*(?:to\s*\d+(\.\d+)?)?\s*(?:Yrs|Years|yr|yrs)\b/i);
      totalExperience = expMatch ? expMatch[0] : 'Experience not specified';
    }

    // Clean cloned text so host sidebars / injected Paperclip UI never leak in
    const cleanClone = primaryContainer.cloneNode(true);
    EXCLUDED_SIDEBAR_SELECTORS.forEach(sel => {
      try { cleanClone.querySelectorAll(sel).forEach(el => el.remove()); } catch (e) { /* ignore */ }
    });
    cleanClone.querySelectorAll('script, style, button, svg, noscript, nav, header, #pc-audit-modal, #pc-trigger').forEach(el => el.remove());

    const attachedCvText = extractAttachedCvText();
    let fullProfileRawText = cleanText(cleanClone.innerText);
    if (attachedCvText) {
      fullProfileRawText += '\n\n=== ATTACHED RESUME / CV TEXT (FROM CV-IFRAME) ===\n' + attachedCvText;
    }
    if (fullProfileRawText.length > 50000) {
      fullProfileRawText = fullProfileRawText.slice(0, 50000);
    }

    // Notice Period
    let noticePeriod = 'Not specified';
    const noticeCandidateEls = Array.from(primaryContainer.querySelectorAll(
      '[class*="notice"], [class*="Notice"], .notice-period, [title*="Notice"], [title*="notice"], [data-notice], [class*="availability"], [title*="Availability"]'
    )).filter(el => !isInsideExcludedSidebar(el));

    if (noticeCandidateEls.length > 0) {
      const rawText = cleanText(noticeCandidateEls[0].innerText);
      const parsedMatch = rawText.match(/(?:notice\s*period|notice|availability)\s*[:\-–]?\s*(\b\d+\s*(?:days?|months?|mths?)\b|immediate(?:ly)?|serving\s*notice)/i);
      noticePeriod = parsedMatch ? cleanText(parsedMatch[1]) : (rawText || 'Not specified');
    } else {
      const strictNoticeMatch = fullProfileRawText.match(/(?:notice\s*period|notice|available\s*(?:to\s*join)?\s*(?:in|within)?|availability)\s*[:\-–]?\s*(\b\d+\s*(?:days?|months?|mths?)\b|immediate(?:ly)?|serving\s*notice)/i);
      if (strictNoticeMatch) {
        noticePeriod = cleanText(strictNoticeMatch[1]);
      } else {
        const servingMatch = fullProfileRawText.match(/\b(serving\s*notice|immediate\s*joiner|immediate\s*availability)\b/i);
        noticePeriod = servingMatch ? cleanText(servingMatch[0]) : 'Not specified';
      }
    }

    // Location & Salary
    const locEls = Array.from(primaryContainer.querySelectorAll('.loc, [class*="location"]')).filter(el => !isInsideExcludedSidebar(el));
    const currentLocation = cleanText(locEls.length > 0 ? locEls[0].innerText : 'Location not specified');

    const salEls = Array.from(primaryContainer.querySelectorAll('.salary, [class*="salary"]')).filter(el => !isInsideExcludedSidebar(el));
    const annualSalary = cleanText(salEls.length > 0 ? salEls[0].innerText : 'Not disclosed');

    // Skills
    const skillElements = Array.from(primaryContainer.querySelectorAll('.tags-gt, .tags, [class*="skill"], .skill-tag, .chip, [class*="tag"]'))
      .filter(el => !isInsideExcludedSidebar(el));
    const keySkills = [];
    skillElements.forEach(el => {
      const s = cleanText(el.innerText);
      if (s && s.length < 50 && !keySkills.includes(s)) keySkills.push(s);
    });

    // Work Experiences & Projects
    const expContainers = Array.from(primaryContainer.querySelectorAll(
      '.experience-sec, .work-history-item, .exp-item, .job-detail, .experience-card, [class*="experience-item"], [class*="work-history"], .timeline-item, .project-details, .projects-sec, [class*="project-item"]'
    )).filter(el => !isInsideExcludedSidebar(el));

    const experiences = [];
    if (expContainers.length > 0) {
      expContainers.forEach(container => {
        const compEl = container.querySelector('.company, .org, [class*="company"], h3, h4');
        const roleEl = container.querySelector('.designation, .role, [class*="designation"]');
        const durEl = container.querySelector('.duration, .dates, [class*="duration"], [class*="date"]');
        const descEls = Array.from(container.querySelectorAll('.desc, .description, [class*="description"], ul, p'));
        const desc = descEls.length > 0 ? cleanText(descEls.map(d => d.innerText).join(' ')) : cleanText(container.innerText);

        experiences.push({
          company: cleanText(compEl ? compEl.innerText : 'Company'),
          designation: cleanText(roleEl ? roleEl.innerText : currentDesignation),
          duration: cleanText(durEl ? durEl.innerText : ''),
          description: desc
        });
      });
    }

    if (experiences.length === 0) {
      experiences.push({
        company: 'Career History',
        designation: currentDesignation,
        duration: totalExperience,
        description: fullProfileRawText.slice(0, 10000)
      });
    }

    const headlineCandidateEls = Array.from(primaryContainer.querySelectorAll('.resume-headline, .summary, [class*="headline"]'))
      .filter(el => !isInsideExcludedSidebar(el));
    const resumeHeadline = cleanText(headlineCandidateEls.length > 0 ? headlineCandidateEls[0].innerText : '');

    return {
      candidateId,
      fullName,
      currentDesignation,
      totalExperience,
      noticePeriod,
      currentLocation,
      annualSalary,
      keySkills,
      experiences,
      resumeHeadline,
      fullProfileRawText
    };
  }

  // ============================================================
  // SECTION 3 — API SEAM + SHARED CONTEXT (backend is authoritative)
  // ============================================================

  /**
   * window.PCExtAPI is loaded by api.js before this script. In an isolated
   * world without it (or a broken injection) we must never guess role/auth
   * state — we show a neutral initialisation failure instead.
   */
  const API = (typeof window !== 'undefined' && window.PCExtAPI) ? window.PCExtAPI : null;

  const state = {
    initialised: !!API,
    context: null,          // last activeRole()/refreshContext() result
    contextError: null,     // code when the context could not be read
    banner: null,           // null | 'stale' | 'refreshing' | 'refresh-failed'
    noteDismissed: false,   // page-note dismissed by the user (reset on navigation)
    evalInFlight: false,
    auditInFlight: false,
    lastAudit: null,        // in-memory only; discarded on navigation
    lastCardSummary: null,
    modalName: null,
    modalData: null,
    pendingAudit: null,     // { platform } for Retry
    pendingEvaluation: false,
    returnFocus: null
  };

  /** Read the shared context (auth + global active role + configuration). */
  async function fetchContext() {
    if (!state.initialised) return null;
    try {
      state.context = await API.activeRole();
      state.contextError = null;
      if (state.banner === 'refresh-failed') clearBanner();
    } catch (err) {
      state.context = null;
      state.contextError = errCode(err, 'auth.unavailable');
    }
    syncBanner();
    updateTrigger();
    return state.context;
  }

  /**
   * The single blocker resolver used by the trigger, badges and actions.
   * Returns null when evaluation is allowed, otherwise an explainable reason.
   */
  function getBlocker() {
    if (!state.initialised) {
      return { code: 'seam.missing', modal: 'failed', label: COPY.appName, copy: COPY.seamMissing };
    }
    if (state.contextError) return blockerForCode(state.contextError);
    const ctx = state.context;
    if (!ctx) {
      // Context still loading: not a blocker, actions proceed and re-check.
      return { code: 'context.loading', modal: null, label: auditLabel(), copy: COPY.roleLoading };
    }
    if (!ctx.role) return blockerForCode('role.none');
    if (ctx.role.lifecycle !== 'Active') return blockerForCode('role.unusable');
    if (ctx.stale) return blockerForCode('role.switched');
    if (!ctx.config) return blockerForCode('config.missing');
    return null;
  }

  function blockerForCode(code) {
    switch (code) {
      case 'auth.expired':
        return { code: code, modal: 'auth-required', label: COPY.triggerAuth, copy: COPY.authExpired };
      case 'auth.unauthenticated':
        return { code: code, modal: 'auth-required', label: COPY.triggerAuth, copy: COPY.authUnauthenticated };
      case 'auth.unavailable':
        return { code: code, modal: 'auth-required', label: COPY.triggerAuth, copy: COPY.authUnavailable };
      case 'role.none':
        return { code: code, modal: 'no-active-role', label: COPY.triggerNoRole, copy: COPY.roleNone };
      case 'role.unusable':
        return { code: code, modal: 'no-active-role', label: auditLabel(), copy: COPY.roleUnusable };
      case 'role.switched':
        return { code: code, modal: 'stale-context', label: auditLabel(), copy: COPY.staleBanner };
      case 'config.missing':
        return { code: code, modal: 'config-missing', label: auditLabel(), copy: COPY.configMissingPublished };
      case 'seam.missing':
        return { code: code, modal: 'failed', label: COPY.appName, copy: COPY.seamMissing };
      default:
        return { code: code, modal: 'failed', label: auditLabel(), copy: COPY.evalFailed };
    }
  }

  /** Map an error code to the modal state that explains it (04 §3.2). */
  function modalStateForCode(code) {
    switch (code) {
      case 'auth.expired':
      case 'auth.unauthenticated':
      case 'auth.unavailable':
        return 'auth-required';
      case 'role.none':
      case 'role.unusable':
        return 'no-active-role';
      case 'role.switched':
        return 'stale-context';
      case 'config.missing':
        return 'config-missing';
      case 'provider.unavailable':
        return 'provider-unavailable';
      case 'data.incomplete':
        return 'incomplete';
      default:
        return 'failed';
    }
  }

  function authCopyForCode(code) {
    if (code === 'auth.expired') return COPY.authExpired;
    if (code === 'auth.unauthenticated') return COPY.authUnauthenticated;
    return COPY.authUnavailable;
  }

  function providerCopyForCode(code) {
    if (code === 'provider.rateLimited') return COPY.providerRateLimited;
    if (code === 'provider.timeout') return COPY.providerTimeout;
    return COPY.providerUnavailable;
  }

  // ============================================================
  // SECTION 4 — CONTEXT BANNER (role switched elsewhere; never auto-switch)
  // ============================================================

  function syncBanner() {
    if (state.context && state.context.stale) setBanner('stale');
    else if (state.banner === 'stale') clearBanner();
  }

  function setBanner(kind, code) {
    if (!state.initialised) return;
    state.banner = kind;
    let banner = document.getElementById('pc-context-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'pc-context-banner';
      banner.className = 'pc-banner';
      document.body.appendChild(banner);
    }
    banner.setAttribute('role', kind === 'refresh-failed' ? 'alert' : 'status');

    let text = COPY.staleBanner;
    if (kind === 'refreshing') text = COPY.refreshingContext;
    if (kind === 'refresh-failed') text = COPY.refreshFailed;
    if (kind === 'stale' && code === 'config.missing') text = COPY.configConflict;

    const canRefresh = kind !== 'refreshing';
    banner.innerHTML =
      '<span class="pc-banner-text">' + esc(text) + '</span>' +
      (canRefresh
        ? '<button type="button" class="pc-banner-action" data-pc-banner-action="refresh">' + esc(COPY.actionRefreshSharedContext) + '</button>'
        : '') +
      '<button type="button" class="pc-banner-dismiss" data-pc-banner-action="dismiss" aria-label="' + esc(COPY.actionClose) + '">&times;</button>';

    banner.onclick = function (event) {
      const btn = event.target.closest('[data-pc-banner-action]');
      if (!btn) return;
      if (btn.getAttribute('data-pc-banner-action') === 'refresh') refreshSharedContext();
      else clearBanner();
    };
  }

  function clearBanner() {
    state.banner = null;
    const banner = document.getElementById('pc-context-banner');
    if (banner) banner.remove();
  }

  /** "Refresh shared context" (04 §2.7) — user-initiated, never automatic. */
  async function refreshSharedContext() {
    if (!state.initialised) return { ok: false, code: 'seam.missing' };
    setBanner('refreshing');
    try {
      state.context = await API.refreshContext();
      state.contextError = null;
      clearBanner();
      updateTrigger();
      return { ok: true };
    } catch (err) {
      const code = errCode(err, 'auth.unavailable');
      state.context = null;
      state.contextError = code;
      setBanner('refresh-failed', code);
      updateTrigger();
      return { ok: false, code: code };
    }
  }

  // ============================================================
  // SECTION 5 — CARD BADGES (canonical verdicts only; no identity data)
  // ============================================================

  function clearCardBadges() {
    document.querySelectorAll('.pc-badge-row').forEach(function (row) { row.remove(); });
    getCandidateCardElements().forEach(function (card) { card.classList.remove('pc-card-evaluated'); });
  }

  /**
   * Placement: after the card header/title row so host actions (select,
   * shortlist, view profile) are never covered (03 §3.1).
   */
  function insertBadgeRow(card, html) {
    const existing = card.querySelector('.pc-badge-row');
    if (existing) existing.remove();

    const row = document.createElement('div');
    row.className = 'pc-badge-row';
    row.innerHTML = html;

    const anchor = card.querySelector('.title, .designation, h2, h3, header') || card.firstElementChild || card;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(row, anchor.nextSibling);
    else card.appendChild(row);
    return row;
  }

  /** Requested/Processing badge (03 §3.2). */
  function injectEvaluatingBadge(card) {
    insertBadgeRow(card,
      '<span class="pc-badge pc-badge--evaluating" role="status">' +
      '<span class="pc-badge-spinner" aria-hidden="true"></span>' + esc(COPY.badgeEvaluating) +
      '</span>');
  }

  /**
   * Failed evaluations get NO verdict badge — a neutral status chip instead
   * (03 §3.2 "Failed"; 04 §5 terminology "Failed (status)").
   */
  function injectFailedChip(card) {
    insertBadgeRow(card,
      '<span class="pc-badge pc-badge--failed" role="status" ' +
      'title="' + esc(COPY.evalFailed) + '" ' +
      'aria-label="' + esc('Evaluation failed (status). ' + COPY.labelNoScoreOrVerdictFabricated) + '">' +
      esc(COPY.badgeFailedStatus) + ' <span class="pc-badge-kind">(status)</span></span>');
  }

  /** Blocked (no auth / no role / stale / no config) badge (03 §3.2). */
  function injectSetupRequiredBadge(card, blocker) {
    const row = insertBadgeRow(card,
      '<button type="button" class="pc-badge pc-badge--setup" ' +
      'title="' + esc(blocker ? blocker.copy : COPY.badgeSetupRequired) + '" ' +
      'aria-label="' + esc(COPY.badgeSetupRequired + '. ' + (blocker ? blocker.copy : '')) + '">' +
      esc(COPY.badgeSetupRequired) + '</button>');
    const btn = row.querySelector('button');
    if (btn) {
      btn.addEventListener('click', function () {
        openModal((blocker && blocker.modal) || 'failed', {
          kind: 'evaluation',
          blocker: blocker || null,
          code: (blocker && blocker.code) || 'eval.failed',
          copy: (blocker && blocker.copy) || COPY.evalFailed
        });
      });
    }
  }

  /** Completed verdict badge: canonical verdict + score (omitted when null). */
  function injectVerdictBadge(card, result, configVersion) {
    const verdict = result.verdict;
    const modifier = VERDICT_MODIFIER[verdict] || 'insufficient';
    const hasScore = result.score !== null && result.score !== undefined;
    const aria = 'Paperclip evaluation: ' + verdict +
      (hasScore ? ', score ' + result.score : '') +
      ', against ' + fmt(COPY.labelConfigurationVersion, { N: configVersion });

    const row = insertBadgeRow(card,
      '<button type="button" class="pc-badge pc-badge--' + modifier + '" ' +
      'aria-label="' + esc(aria) + '" title="' + esc(COPY.badgeTooltip) + '">' +
      '<span class="pc-badge-dot" aria-hidden="true"></span>' +
      '<span class="pc-badge-verdict">' + esc(verdict) + '</span>' +
      (hasScore ? '<span class="pc-badge-score">' + esc(result.score) + '</span>' : '') +
      '</button>' +
      '<span class="pc-badge-note">' + esc(fmt(COPY.evaluatedAgainstConfig, { N: configVersion })) + '</span>');

    card.classList.add('pc-card-evaluated');
    card.setAttribute('data-pc-verdict', VERDICT_MODIFIER[verdict] || 'unknown');

    const btn = row.querySelector('button');
    if (btn) {
      btn.addEventListener('click', function () {
        openModal('card-result', {
          kind: 'cards',
          platform: resolvePlatform(),
          result: result,
          configVersion: configVersion
        });
      });
    }
  }

  // ============================================================
  // SECTION 6 — FLOATING TRIGGER (supported profile pages only)
  // ============================================================

  function mountTrigger() {
    if (document.getElementById('pc-trigger')) return;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.id = 'pc-trigger';
    trigger.className = 'pc-trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'pc-audit-modal');
    trigger.innerHTML =
      '<span class="pc-trigger-dot" hidden aria-hidden="true"></span>' +
      '<span class="pc-trigger-spinner" hidden aria-hidden="true"></span>' +
      '<span class="pc-trigger-label">' + esc(auditLabel()) + '</span>';

    trigger.addEventListener('click', function () {
      const blocker = getBlocker();
      if (blocker && blocker.modal) {
        openModal(blocker.modal, {
          kind: 'audit',
          platform: resolvePlatform(),
          blocker: blocker,
          code: blocker.code,
          copy: blocker.copy
        });
        return;
      }
      // Ready (or context still loading — runProfileAudit re-checks it).
      runProfileAudit('auto');
    });

    document.body.appendChild(trigger);

    const reason = document.createElement('span');
    reason.id = 'pc-trigger-reason';
    reason.className = 'pc-trigger-reason';
    reason.hidden = true;
    document.body.appendChild(reason);
    trigger.setAttribute('aria-describedby', 'pc-trigger-reason');

    updateTrigger();
  }

  function updateTrigger() {
    const trigger = document.getElementById('pc-trigger');
    if (!trigger) return;
    const reason = document.getElementById('pc-trigger-reason');

    const blocker = getBlocker();
    const label = blocker && blocker.code !== 'context.loading' ? blocker.label : auditLabel();
    const blocked = !!(blocker && blocker.modal);

    trigger.querySelector('.pc-trigger-label').textContent = label;
    trigger.classList.toggle('pc-trigger--blocked', blocked);
    trigger.classList.toggle('pc-trigger--processing', state.auditInFlight);

    if (blocked && blocker) {
      trigger.setAttribute('aria-disabled', 'true');
      trigger.setAttribute('aria-label', label + '. ' + blocker.copy);
      if (reason) {
        reason.textContent = blocker.copy;
        reason.hidden = false;
      }
    } else {
      trigger.removeAttribute('aria-disabled');
      // Visible label is the canonical `Paperclip` (03 §4.2); the accessible
      // name additionally describes the action using canonical copy.
      trigger.setAttribute('aria-label', label + ' — ' + COPY.actionRunProfileAudit);
      if (reason) {
        reason.textContent = '';
        reason.hidden = true;
      }
    }

    const spinner = trigger.querySelector('.pc-trigger-spinner');
    if (spinner) spinner.hidden = !state.auditInFlight;
    const dot = trigger.querySelector('.pc-trigger-dot');
    if (dot) dot.hidden = !state.lastAudit;
    trigger.setAttribute('aria-expanded', document.getElementById('pc-audit-modal') ? 'true' : 'false');
  }

  // ============================================================
  // SECTION 7 — PAGE NOTE (unsupported / unknown / seam missing)
  //   No trigger on these surfaces — explicit reason + web workspace link.
  // ============================================================

  function mountPageNote(reason, detail) {
    if (!document.body || state.noteDismissed) return;
    let note = document.getElementById('pc-page-note');
    if (!note) {
      note = document.createElement('div');
      note.id = 'pc-page-note';
      note.className = 'pc-page-note';
      document.body.appendChild(note);
    } else if (note.getAttribute('data-reason') === reason) {
      return; // already showing this reason — keep the user's dismissal state
    }
    note.setAttribute('data-reason', reason);
    note.innerHTML =
      '<span class="pc-page-note-title">' + esc(COPY.appName) + '</span>' +
      '<span class="pc-page-note-text">' + esc(reason) + '</span>' +
      (detail ? '<span class="pc-page-note-detail">' + esc(detail) + '</span>' : '') +
      '<a class="pc-page-note-link" href="' + esc(WEB_WORKSPACE_URL) + '" ' +
      'target="_blank" rel="noopener noreferrer" title="' + esc(COPY.appName + ' web workspace') + '">' +
      esc(COPY.actionOpenWebApp) + '</a>' +
      '<button type="button" class="pc-page-note-dismiss" aria-label="' + esc(COPY.actionClose) + '">&times;</button>';

    note.querySelector('.pc-page-note-dismiss').addEventListener('click', function () {
      state.noteDismissed = true;
      note.remove();
    });
  }

  function removePageNote() {
    state.noteDismissed = false;
    const note = document.getElementById('pc-page-note');
    if (note) note.remove();
  }

  /** Decide which in-page surface (if any) this page gets. */
  function mountSurface() {
    if (!document.body) return;
    if (!state.initialised) {
      removeTrigger();
      mountPageNote(COPY.seamMissing, COPY.seamMissingDetail);
      return;
    }
    const kind = detectPageKind();
    if (kind === 'profile') {
      removePageNote();
      mountTrigger();
    } else if (kind === 'cards') {
      // Search surface: popup drives evaluation; badges appear on request.
      removePageNote();
      removeTrigger();
    } else {
      removeTrigger();
      mountPageNote(kind === 'unknown' ? COPY.platformUnknown : COPY.platformUnsupported, null);
    }
    updateTrigger();
  }

  function removeTrigger() {
    const trigger = document.getElementById('pc-trigger');
    if (trigger) trigger.remove();
    const reason = document.getElementById('pc-trigger-reason');
    if (reason) reason.remove();
  }

  // ============================================================
  // SECTION 8 — AUDIT MODAL (role="dialog", focus trap, exact copy)
  // ============================================================

  function ensureModalShell() {
    let overlay = document.getElementById('pc-audit-modal');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.className = 'pc-modal-overlay';
    overlay.id = 'pc-audit-modal';
    overlay.innerHTML =
      '<div class="pc-modal-card" role="dialog" aria-modal="true" aria-labelledby="pc-modal-title" aria-describedby="pc-modal-subtitle">' +
      '<div class="pc-modal-header">' +
      '<div class="pc-modal-head-text">' +
      '<div class="pc-modal-title" id="pc-modal-title">' + esc(COPY.modalTitleAudit) + '</div>' +
      '<div class="pc-modal-subtitle" id="pc-modal-subtitle"></div>' +
      '</div>' +
      '<button type="button" class="pc-modal-close" data-pc-action="close" aria-label="' + esc(COPY.actionClose) + '">&times;</button>' +
      '</div>' +
      '<div class="pc-modal-body" id="pc-modal-body"></div>' +
      '<div class="pc-modal-footer" id="pc-modal-footer"></div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (event) {
      const actionBtn = event.target.closest('[data-pc-action]');
      if (actionBtn) {
        handleModalAction(actionBtn.getAttribute('data-pc-action'));
        return;
      }
      // Backdrop click closes (non-destructive only — 03 §5.2).
      if (event.target === overlay) closeModal();
    });

    return overlay;
  }

  function openModal(name, data) {
    const wasOpen = !!document.getElementById('pc-audit-modal');
    if (!wasOpen) state.returnFocus = document.activeElement;
    ensureModalShell();
    renderModal(name, data);
    if (!wasOpen) {
      const closeBtn = document.querySelector('#pc-audit-modal .pc-modal-close');
      if (closeBtn) closeBtn.focus();
    }
    updateTrigger();
  }

  function closeModal() {
    const overlay = document.getElementById('pc-audit-modal');
    if (!overlay) return;
    overlay.remove();
    state.modalName = null;
    state.modalData = null;
    const returnFocus = state.returnFocus;
    state.returnFocus = null;
    updateTrigger();
    if (returnFocus && typeof returnFocus.focus === 'function') {
      try { returnFocus.focus(); } catch (e) { /* element gone */ }
    }
  }

  function renderModal(name, data) {
    const overlay = ensureModalShell();
    state.modalName = name;
    state.modalData = data || {};

    const title = (data && data.title) ||
      (name === 'card-result' ? COPY.modalTitleEvaluation : COPY.modalTitleAudit);
    overlay.querySelector('#pc-modal-title').textContent = title;
    overlay.querySelector('#pc-modal-subtitle').innerHTML = contextBarHtml(data || {});
    overlay.querySelector('#pc-modal-body').innerHTML = (BODY_RENDERERS[name] || BODY_RENDERERS.failed)(data || {});
    overlay.querySelector('#pc-modal-footer').innerHTML = (FOOTER_RENDERERS[name] || FOOTER_RENDERERS.failed)(data || {});

    if (name === 'completed' && data && data.audit) state.lastAudit = data.audit;
    updateTrigger();
  }

  /** Context bar: platform · global active role · configuration version. */
  function contextBarHtml(data) {
    const parts = [];
    const platform = data.platform || resolvePlatform();
    parts.push(platform === 'linkedin' ? COPY.platformLinkedin : COPY.platformNaukri);

    const ctx = state.context;
    if (ctx && ctx.role) parts.push(COPY.labelGlobalActiveRole + ': ' + ctx.role.title);
    else parts.push(COPY.labelGlobalActiveRole + ': ' + COPY.roleLoading);

    const version = (data.audit && data.audit.configVersion !== undefined && data.audit.configVersion !== null)
      ? data.audit.configVersion
      : (data.configVersion !== undefined && data.configVersion !== null
        ? data.configVersion
        : (ctx && ctx.config ? ctx.config.version : null));
    parts.push(version !== null && version !== undefined
      ? fmt(COPY.labelConfigurationVersion, { N: version })
      : COPY.configUnknown);

    return parts.map(esc).join(' <span class="pc-sep" aria-hidden="true">&middot;</span> ');
  }

  function formatDate(value) {
    if (!value) return '';
    try {
      const date = new Date(value);
      if (isNaN(date.getTime())) return String(value);
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
    } catch (e) {
      return String(value);
    }
  }

  // ---------------------------------------------------------- body renderers

  function bodyLoading(data) {
    const ctx = state.context;
    const roleTitle = ctx && ctx.role ? ctx.role.title : null;
    const version = ctx && ctx.config ? ctx.config.version : null;
    const processing = (roleTitle && version !== null && version !== undefined)
      ? fmt(COPY.auditProcessing, { Role: roleTitle, N: version })
      : COPY.roleLoading;

    return '' +
      '<div class="pc-state">' +
      '<div class="pc-spinner pc-spinner--lg" aria-hidden="true"></div>' +
      '<p class="pc-state-copy">' + esc(processing) + '</p>' +
      '<p class="pc-state-sub">' + esc(COPY.usesGlobalActiveRole) + '</p>' +
      '<ol class="pc-steps" aria-live="polite">' +
      COPY.loadingSteps.map(function (step) { return '<li class="pc-step">' + esc(step) + '</li>'; }).join('') +
      '</ol>' +
      '<p class="pc-note">' + esc(COPY.closeWindowNote) + '</p>' +
      '</div>';
  }

  function requirementTable(caption, rows) {
    if (!rows || rows.length === 0) {
      return '<section class="pc-section"><h3 class="pc-section-title">' + esc(caption) + '</h3>' +
        '<p class="pc-empty">' + esc(COPY.none) + '</p></section>';
    }
    const body = rows.map(function (row) {
      const missing = row.evidence === COPY.evidenceMissing;
      const note = missing ? COPY.evidenceMissingNote : '—';
      return '<tr>' +
        '<td>' + esc(row.req) + '</td>' +
        '<td>' + esc(row.result) + '</td>' +
        '<td><span class="pc-ev-chip ' + evidenceModifier(row.evidence) + '">' + esc(row.evidence) + '</span></td>' +
        '<td class="pc-note-cell">' + esc(note) + '</td>' +
        '</tr>';
    }).join('');

    return '<section class="pc-section">' +
      '<h3 class="pc-section-title">' + esc(caption) + '</h3>' +
      '<div class="pc-table-wrap"><table class="pc-table">' +
      '<caption class="sr-only">' + esc(caption) + '</caption>' +
      '<thead><tr>' +
      '<th scope="col">Requirement</th><th scope="col">Result</th>' +
      '<th scope="col">Evidence status</th><th scope="col">Notes</th>' +
      '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      '</section>';
  }

  function evidenceModifier(evidence) {
    switch (evidence) {
      case COPY.evidenceSupported: return 'pc-ev--supported';
      case COPY.evidencePartiallySupported: return 'pc-ev--partial';
      case COPY.evidenceMissing: return 'pc-ev--missing';
      case COPY.evidenceContradicted: return 'pc-ev--contradicted';
      default: return 'pc-ev--unknown';
    }
  }

  function listSection(title, items, variant) {
    const body = (items && items.length)
      ? '<ul class="pc-list">' + items.map(function (item) { return '<li>' + esc(item) + '</li>'; }).join('') + '</ul>'
      : '<p class="pc-empty">' + esc(COPY.none) + '</p>';
    return '<section class="pc-section pc-section--' + variant + '">' +
      '<h3 class="pc-section-title">' + esc(title) + '</h3>' + body + '</section>';
  }

  function knockoutSection(audit) {
    const ko = Array.isArray(audit.knockout) ? audit.knockout : [];
    let body;
    if (ko.length === 0) {
      body = '<p class="pc-empty">' + esc(COPY.none) + '</p>';
    } else {
      body = '<ul class="pc-list pc-list--knockout">' + ko.map(function (item) {
        const text = typeof item === 'string'
          ? item
          : (item.reason || item.rule || item.req || JSON.stringify(item));
        return '<li>' + esc(text) + '</li>';
      }).join('') + '</ul>';
    }
    return '<section class="pc-section">' +
      '<h3 class="pc-section-title">Knockout rules</h3>' +
      '<p class="pc-note">Knockout rules are separate from the weighted score.</p>' +
      body + '</section>';
  }

  function privacyBlock() {
    return '<div class="pc-privacy">' +
      '<p>' + esc(COPY.privacyIdentity) + '</p>' +
      '<p>' + esc(COPY.privacyMissingEvidence) + '</p>' +
      '<p>' + esc(COPY.recruiterDecision) + '</p>' +
      '</div>';
  }

  function verdictChipHtml(verdict, score) {
    const modifier = VERDICT_MODIFIER[verdict] || 'insufficient';
    const hasScore = score !== null && score !== undefined;
    return '<span class="pc-verdict-chip pc-verdict--' + modifier + '">' +
      '<span class="pc-badge-dot" aria-hidden="true"></span>' + esc(verdict) + '</span>' +
      (hasScore ? '<span class="pc-score" aria-label="Score ' + esc(score) + ' of 100">' + esc(score) + '</span>' : '');
  }

  function bodyCompleted(data) {
    const audit = data.audit || {};
    const version = audit.configVersion;
    const published = audit.publishedAt ? formatDate(audit.publishedAt) : '';
    const hasScore = audit.score !== null && audit.score !== undefined;
    const knockoutTriggered = Array.isArray(audit.knockout) && audit.knockout.length > 0;

    return '' +
      '<div class="pc-summary">' +
      '<div class="pc-summary-verdict">' + verdictChipHtml(audit.verdict, audit.score) + '</div>' +
      '<dl class="pc-stats">' +
      '<div class="pc-stat"><dt>' + esc(COPY.confidenceLabel) +
      ' <span class="pc-proposal-tag" title="' + esc(COPY.proposalTagTitle) + '">' + esc(COPY.proposalTag) + '</span></dt>' +
      '<dd>' + esc(audit.confidence || COPY.evidenceUnknown) + '</dd></div>' +
      '<div class="pc-stat"><dt>Status</dt><dd>' + esc(audit.status || 'Completed') + '</dd></div>' +
      '<div class="pc-stat"><dt>Knockout</dt><dd>' + esc(knockoutTriggered ? 'Triggered' : COPY.none) + '</dd></div>' +
      '</dl>' +
      '</div>' +

      '<div class="pc-config-block">' +
      '<p class="pc-config-line">' + esc(COPY.usesGlobalActiveRole) + '</p>' +
      '<p class="pc-config-line">' + esc(fmt(COPY.evaluatedAgainstConfig, { N: version })) +
      (published ? ' (' + esc(published) + ')' : '') + '</p>' +
      '<p class="pc-config-line">' + esc(COPY.labelNotRecalculated) + '</p>' +
      (hasScore ? '' : '<p class="pc-config-line">' + esc(COPY.labelNoScoreOrVerdictFabricated) + '</p>') +
      '</div>' +

      '<section class="pc-section">' +
      '<h3 class="pc-section-title">Executive summary</h3>' +
      '<p class="pc-prose">' + esc(audit.summary || COPY.evidenceInsufficient) + '</p>' +
      '</section>' +

      requirementTable('Mandatory requirements', audit.mandatory) +
      requirementTable('Preferred requirements', audit.preferred) +
      '<p class="pc-note">' + esc(COPY.missingNotFailed) + '</p>' +

      '<div class="pc-dual">' +
      listSection('Strengths', audit.strengths, 'strengths') +
      listSection('Gaps', audit.gaps, 'gaps') +
      '</div>' +

      knockoutSection(audit) +

      '<section class="pc-section">' +
      '<h3 class="pc-section-title">Reasoning</h3>' +
      '<p class="pc-prose">' + esc(audit.reasoning || COPY.evidenceInsufficient) + '</p>' +
      '</section>' +

      privacyBlock() +

      '<div class="pc-meta-block">' +
      '<span class="pc-meta">Request ID: ' + esc(audit.requestId || '—') + '</span>' +
      '<span class="pc-meta">Configuration v' + esc(version) + '</span>' +
      '<span class="pc-meta">Platform: ' + esc(data.platform === 'linkedin' ? 'linkedin' : 'naukri') + '</span>' +
      '<span class="pc-meta">Identity retained: no</span>' +
      '</div>';
  }

  function bodyCardResult(data) {
    const result = data.result || {};
    const version = data.configVersion;
    const hasScore = result.score !== null && result.score !== undefined;

    return '' +
      '<div class="pc-summary">' +
      '<div class="pc-summary-verdict">' + verdictChipHtml(result.verdict, result.score) + '</div>' +
      '<dl class="pc-stats">' +
      '<div class="pc-stat"><dt>' + esc(COPY.confidenceLabel) +
      ' <span class="pc-proposal-tag" title="' + esc(COPY.proposalTagTitle) + '">' + esc(COPY.proposalTag) + '</span></dt>' +
      '<dd>' + esc(result.confidence || COPY.evidenceUnknown) + '</dd></div>' +
      '<div class="pc-stat"><dt>Status</dt><dd>' + esc(result.status || 'Completed') + '</dd></div>' +
      '</dl>' +
      '</div>' +

      '<div class="pc-config-block">' +
      '<p class="pc-config-line">' + esc(COPY.usesGlobalActiveRole) + '</p>' +
      '<p class="pc-config-line">' + esc(fmt(COPY.evaluatedAgainstConfig, { N: version })) + '</p>' +
      '<p class="pc-config-line">' + esc(COPY.labelNotRecalculated) + '</p>' +
      (hasScore ? '' : '<p class="pc-config-line">' + esc(COPY.labelNoScoreOrVerdictFabricated) + '</p>') +
      '<p class="pc-note">' + esc(COPY.missingNotFailed) + '</p>' +
      '</div>' +

      privacyBlock() +

      '<div class="pc-meta-block">' +
      '<span class="pc-meta">Request ID: ' + esc(data.requestId || '—') + '</span>' +
      '<span class="pc-meta">Configuration v' + esc(version) + '</span>' +
      '</div>';
  }

  function stateBlock(statusLabel, copy, extra, variant) {
    return '<div class="pc-state">' +
      '<span class="pc-status-chip pc-status-chip--' + variant + '" role="status">' + esc(statusLabel) + '</span>' +
      '<p class="pc-state-copy" role="alert">' + esc(copy) + '</p>' +
      (extra || '') +
      '</div>';
  }

  function bodyFailed(data) {
    const isAudit = data.kind !== 'evaluation' && data.kind !== 'cards';
    const copy = data.copy || (isAudit ? COPY.auditFailed : COPY.evalFailed);
    const extra =
      '<p class="pc-note">' + esc(COPY.labelNoScoreOrVerdictFabricated) + '</p>' +
      (data.code ? '<p class="pc-meta">Error code: ' + esc(data.code) + '</p>' : '') +
      (data.blocker ? '<p class="pc-note">' + esc(data.blocker.copy) + '</p>' : '');
    return stateBlock(COPY.badgeFailedStatus + ' (status)', copy, extra, 'failed');
  }

  function bodyProviderUnavailable(data) {
    const copy = providerCopyForCode(data.code);
    const extra = '<p class="pc-meta">Error code: ' + esc(data.code || 'provider.unavailable') + '</p>';
    return stateBlock(COPY.badgeFailedStatus + ' (status)', copy, extra, 'failed');
  }

  function bodyIncomplete(data) {
    const missing = (data && data.missing) || [];
    const extra =
      (missing.length
        ? '<p class="pc-note">' + esc(fmt(COPY.dataIncomplete, { missingFields: missing.join(', ') })) + '</p>'
        : '') +
      '<p class="pc-note">' + esc(COPY.privacyMissingEvidence) + '</p>';
    return stateBlock('Incomplete data', COPY.dataIncompleteProfile, extra, 'warn');
  }

  function bodyAuthRequired(data) {
    const code = (data && data.code) || 'auth.unauthenticated';
    const copy = (data && data.copy) || authCopyForCode(code);
    const extra = '<p class="pc-note">' + esc(COPY.privacyIdentity) + '</p>' +
      '<p class="pc-meta">State: ' + esc(code) + '</p>';
    return stateBlock('Auth required', copy, extra, 'warn');
  }

  function bodyNoActiveRole(data) {
    const code = (data && data.code) || 'role.none';
    let copy = COPY.roleNone;
    if (code === 'role.unusable') copy = COPY.roleUnusable;
    else if (code === 'role.paused') copy = COPY.rolePaused;
    else if (code === 'role.archived') copy = COPY.roleArchived;
    else if (code === 'role.draft') copy = COPY.roleDraft;
    else if (data && data.copy) copy = data.copy;
    return stateBlock('No active role', copy, '<p class="pc-meta">State: ' + esc(code) + '</p>', 'warn');
  }

  function bodyConfigMissing(data) {
    return stateBlock('Configuration missing', COPY.configMissingPublished,
      '<p class="pc-note">' + esc(COPY.configUnknown) + '</p>', 'warn');
  }

  function bodyStaleContext(data) {
    const extra = '<p class="pc-note">' + esc(COPY.configConflict) + '</p>' +
      '<p class="pc-meta">State: role.switched</p>';
    return stateBlock('Context out of date', COPY.roleSwitchedElsewhere, extra, 'warn');
  }

  const BODY_RENDERERS = {
    loading: bodyLoading,
    completed: bodyCompleted,
    'card-result': bodyCardResult,
    failed: bodyFailed,
    'provider-unavailable': bodyProviderUnavailable,
    incomplete: bodyIncomplete,
    'auth-required': bodyAuthRequired,
    'no-active-role': bodyNoActiveRole,
    'config-missing': bodyConfigMissing,
    'stale-context': bodyStaleContext
  };

  // --------------------------------------------------------- footer renderers

  function footerButtons(spec) {
    return spec.map(function (btn) {
      const primary = btn.primary ? ' pc-modal-btn--primary' : '';
      return '<button type="button" class="pc-modal-btn' + primary + '" data-pc-action="' + esc(btn.action) + '">' +
        esc(btn.label) + '</button>';
    }).join('');
  }

  const FOOTER_RENDERERS = {
    loading: function () {
      return footerButtons([{ action: 'close', label: COPY.actionClose }]);
    },
    completed: function () {
      return footerButtons([
        { action: 'copy', label: COPY.copyAssessment, primary: true },
        { action: 'openWeb', label: COPY.openInWeb },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    'card-result': function () {
      return footerButtons([
        { action: 'copy', label: COPY.copyAssessment, primary: true },
        { action: 'openWeb', label: COPY.openInWeb },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    failed: function () {
      return footerButtons([
        { action: 'retry', label: COPY.actionRetry, primary: true },
        { action: 'refresh', label: COPY.actionRefreshSharedContext },
        { action: 'openWeb', label: COPY.openInWeb },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    'provider-unavailable': function () {
      return footerButtons([
        { action: 'retry', label: COPY.actionRetry, primary: true },
        { action: 'refresh', label: COPY.actionRefreshSharedContext },
        { action: 'openWeb', label: COPY.openInWeb },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    incomplete: function () {
      return footerButtons([
        { action: 'auditAgain', label: COPY.actionRunProfileAudit, primary: true },
        { action: 'openWeb', label: COPY.openInWeb },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    'auth-required': function (data) {
      const code = (data && data.code) || 'auth.unauthenticated';
      const buttons = [{ action: 'signIn', label: COPY.actionSignIn, primary: true }];
      if (code === 'auth.unavailable') buttons.push({ action: 'retry', label: COPY.actionRetry });
      buttons.push({ action: 'openWeb', label: COPY.openInWeb });
      buttons.push({ action: 'close', label: COPY.actionClose });
      return footerButtons(buttons);
    },
    'no-active-role': function () {
      return footerButtons([
        { action: 'openWeb', label: COPY.actionOpenWebApp, primary: true },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    'config-missing': function () {
      return footerButtons([
        { action: 'openWeb', label: COPY.actionOpenWebApp, primary: true },
        { action: 'close', label: COPY.actionClose }
      ]);
    },
    'stale-context': function () {
      return footerButtons([
        { action: 'refresh', label: COPY.actionRefreshSharedContext, primary: true },
        { action: 'openWeb', label: COPY.openInWeb },
        { action: 'close', label: COPY.actionClose }
      ]);
    }
  };

  // ---------------------------------------------------------- modal actions

  function openWebWorkspace() {
    try { window.open(WEB_WORKSPACE_URL, '_blank', 'noopener noreferrer'); } catch (e) { /* blocked */ }
  }

  function handleModalAction(action) {
    switch (action) {
      case 'close':
        closeModal();
        break;
      case 'retry':
        retryPendingAction();
        break;
      case 'refresh':
        refreshFromModal();
        break;
      case 'openWeb':
      case 'signIn':
        openWebWorkspace();
        break;
      case 'copy':
        copyAssessment();
        break;
      case 'auditAgain':
        runProfileAudit((state.pendingAction && state.pendingAction.platform) || 'auto', { skipReadiness: true });
        break;
      case 'evaluateAgain':
        runCardEvaluation();
        break;
      default:
        break;
    }
  }

  function retryPendingAction() {
    const pending = state.pendingAction;
    if (pending && pending.type === 'cards') {
      runCardEvaluation();
      return;
    }
    runProfileAudit((pending && pending.platform) || 'auto',
      { skipReadiness: !!(pending && pending.skipReadiness) });
  }

  /** Refresh shared context from inside the modal (04 §2.7). */
  async function refreshFromModal() {
    const result = await refreshSharedContext();
    if (!result.ok) return result;
    const blocker = getBlocker();
    if (!blocker || !blocker.modal) {
      // Context is current again — blocker states are no longer truthful.
      if (['stale-context', 'config-missing', 'no-active-role', 'auth-required'].indexOf(state.modalName) !== -1) {
        closeModal();
      } else if (state.modalName) {
        renderModal(state.modalName, state.modalData || {});
      }
    } else if (state.modalName) {
      renderModal(blocker.modal, {
        kind: (state.modalData && state.modalData.kind) || 'audit',
        blocker: blocker,
        code: blocker.code,
        copy: blocker.copy
      });
    }
    return result;
  }

  // --------------------------------------------------------- copy assessment

  /** Non-identifying assessment text only — never candidate identity. */
  function buildAssessmentText() {
    const data = state.modalData || {};
    const lines = [];

    function pushList(title, items) {
      lines.push('');
      lines.push(title + ':');
      if (items && items.length) items.forEach(function (item) { lines.push('- ' + item); });
      else lines.push('- ' + COPY.none);
    }

    function pushRequirements(title, rows) {
      lines.push('');
      lines.push(title + ':');
      if (rows && rows.length) {
        rows.forEach(function (row) {
          lines.push('- ' + row.req + ' | ' + row.result + ' | ' + row.evidence);
        });
      } else {
        lines.push('- ' + COPY.none);
      }
    }

    if (data.audit) {
      const a = data.audit;
      lines.push(COPY.modalTitleAudit);
      lines.push('Verdict: ' + a.verdict);
      if (a.score !== null && a.score !== undefined) lines.push('Score: ' + a.score);
      else lines.push(COPY.labelNoScoreOrVerdictFabricated);
      lines.push(COPY.confidenceLabel + ' (' + COPY.proposalTag + '): ' + (a.confidence || COPY.evidenceUnknown));
      lines.push(fmt(COPY.labelConfigurationVersion, { N: a.configVersion }));
      lines.push(COPY.labelNotRecalculated);
      lines.push('');
      lines.push('Summary: ' + (a.summary || ''));
      pushRequirements('Mandatory requirements', a.mandatory);
      pushRequirements('Preferred requirements', a.preferred);
      pushList('Strengths', a.strengths);
      pushList('Gaps', a.gaps);
      pushList('Knockout rules', Array.isArray(a.knockout) ? a.knockout : []);
      lines.push('');
      lines.push('Reasoning: ' + (a.reasoning || ''));
    } else if (data.result) {
      const r = data.result;
      lines.push(COPY.modalTitleEvaluation);
      lines.push('Verdict: ' + r.verdict);
      if (r.score !== null && r.score !== undefined) lines.push('Score: ' + r.score);
      else lines.push(COPY.labelNoScoreOrVerdictFabricated);
      lines.push(COPY.confidenceLabel + ' (' + COPY.proposalTag + '): ' + (r.confidence || COPY.evidenceUnknown));
      lines.push(fmt(COPY.labelConfigurationVersion, { N: data.configVersion }));
      lines.push(COPY.labelNotRecalculated);
    } else {
      return '';
    }

    lines.push('');
    lines.push(COPY.privacyIdentity);
    lines.push(COPY.privacyMissingEvidence);
    lines.push(COPY.recruiterDecision);
    return lines.join('\n');
  }

  function copyAssessment() {
    const text = buildAssessmentText();
    if (!text) return;
    const btn = document.querySelector('#pc-audit-modal [data-pc-action="copy"]');
    const write = function () {
      if (!btn) return;
      const original = btn.textContent;
      btn.textContent = COPY.copiedToClipboard;
      setTimeout(function () { btn.textContent = original; }, 2000);
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(write, function () { /* clipboard denied */ });
      }
    } catch (e) { /* clipboard unavailable */ }
  }

  // ============================================================
  // SECTION 9 — ACTIONS (user-initiated only; never on page load)
  // ============================================================

  /** Local, non-blocking completeness check before an audit runs (03 §6.5). */
  function missingProfileInputs() {
    const missing = [];
    const root = getPrimaryCandidateContainer();
    const text = elementText(root);
    if (!root || (root === document.body && text.length < 200)) {
      missing.push('profile summary', 'experience', 'skills');
      if (!hasAttachedResumeOnPage()) missing.push('attached CV');
      return missing;
    }
    if (text.length < 120) missing.push('profile summary');
    return missing;
  }

  function copyForCode(code, kind) {
    if (code.indexOf('auth.') === 0) return authCopyForCode(code);
    if (code === 'role.none') return COPY.roleNone;
    if (code === 'role.unusable') return COPY.roleUnusable;
    if (code === 'role.switched') return COPY.roleSwitchedElsewhere;
    if (code === 'config.missing') return COPY.configMissingPublished;
    if (code.indexOf('provider.') === 0) return providerCopyForCode(code);
    if (code === 'data.incomplete') return kind === 'audit' ? COPY.dataIncompleteProfile : COPY.dataIncompleteEvaluation;
    if (code === 'seam.missing') return COPY.seamMissing;
    return kind === 'audit' ? COPY.auditFailed : COPY.evalFailed;
  }

  /**
   * {action:'EVALUATE_CARDS'} — batch card evaluation through the seam.
   * Returns {ok:true, summary} or {ok:false, code}. Failed card results get a
   * neutral "Failed (status)" chip and NEVER a verdict badge.
   */
  async function runCardEvaluation() {
    if (!state.initialised) return { ok: false, code: 'seam.missing' };
    if (state.evalInFlight) return { ok: false, code: 'eval.inflight' };

    const cards = getCandidateCardElements();
    const cardCount = cards.length;
    if (cardCount === 0) return { ok: false, code: 'data.incomplete' };

    state.evalInFlight = true;
    state.pendingAction = { type: 'cards', platform: resolvePlatform() };
    clearCardBadges();
    cards.forEach(injectEvaluatingBadge);

    try {
      await fetchContext();
      const blocker = getBlocker();
      if (blocker && blocker.modal) {
        clearCardBadges();
        cards.forEach(function (card) { injectSetupRequiredBadge(card, blocker); });
        return { ok: false, code: blocker.code };
      }

      const platform = resolvePlatform();
      const payload = assertMinimised({
        idempotencyKey: newIdempotencyKey(),
        platform: platform,
        cardCount: cardCount
      });
      const response = await API.evaluateCards(payload);

      const counts = { strong: 0, match: 0, partial: 0, notrec: 0, insufficient: 0, failed: 0 };
      clearCardBadges();

      if (response.status === 'Failed') {
        cards.forEach(injectFailedChip);
        counts.failed = cardCount;
      } else {
        (response.results || []).forEach(function (result) {
          const key = resultCountKey(result);
          counts[key] += 1;
          const index = result && typeof result.index === 'number' ? result.index : -1;
          const card = index >= 0 ? index < cards.length ? cards[index] : null : null;
          if (!card) return;
          if (key === 'failed') injectFailedChip(card);
          else injectVerdictBadge(card, result, response.configVersion);
        });
      }

      state.lastCardSummary = {
        configVersion: response.configVersion,
        counts: counts,
        total: cardCount
      };
      return { ok: true, summary: state.lastCardSummary };
    } catch (err) {
      const code = errCode(err, 'eval.failed');
      clearCardBadges();
      if (BLOCKER_CODES.indexOf(code) !== -1) {
        const blocker = blockerForCode(code);
        cards.forEach(function (card) { injectSetupRequiredBadge(card, blocker); });
      } else {
        cards.forEach(injectFailedChip);
      }
      return { ok: false, code: code };
    } finally {
      state.evalInFlight = false;
    }
  }

  /** Map one card result to a summary count key; anything unsafe is 'failed'. */
  function resultCountKey(result) {
    if (!result || result.status === 'Failed' || !result.verdict) return 'failed';
    switch (result.verdict) {
      case 'Strong Match': return 'strong';
      case 'Match': return 'match';
      case 'Partial Match': return 'partial';
      case 'Not Recommended': return 'notrec';
      case 'Insufficient Evidence': return 'insufficient';
      default: return 'failed';
    }
  }

  /**
   * {action:'RUN_PROFILE_AUDIT'} — profile audit through the seam, opening the
   * modal in the state that matches the outcome. Returns {ok:true} | {ok:false, code}.
   */
  async function runProfileAudit(requestedPlatform, options) {
    options = options || {};
    const platform = normalisePlatform(requestedPlatform);
    state.pendingAction = {
      type: 'audit',
      platform: requestedPlatform || 'auto',
      skipReadiness: !!options.skipReadiness
    };

    if (!state.initialised) {
      openModal('failed', { kind: 'audit', platform: platform, code: 'seam.missing', copy: COPY.seamMissing });
      return { ok: false, code: 'seam.missing' };
    }
    if (state.auditInFlight) return { ok: false, code: 'eval.inflight' };

    state.auditInFlight = true;
    openModal('loading', { kind: 'audit', platform: platform });

    try {
      await fetchContext();
      const blocker = getBlocker();
      if (blocker && blocker.modal) {
        renderModal(blocker.modal, {
          kind: 'audit',
          platform: platform,
          blocker: blocker,
          code: blocker.code,
          copy: blocker.copy
        });
        return { ok: false, code: blocker.code };
      }
      if (!blocker) {
        // Context known: refresh the loading copy with role + configuration vN.
        renderModal('loading', { kind: 'audit', platform: platform });
      }

      if (!options.skipReadiness) {
        const missing = missingProfileInputs();
        if (missing.length > 0) {
          renderModal('incomplete', { kind: 'audit', platform: platform, missing: missing });
          return { ok: false, code: 'data.incomplete' };
        }
      }

      const payload = assertMinimised({
        idempotencyKey: newIdempotencyKey(),
        platform: platform,
        hasAttachedCv: hasAttachedResumeOnPage()
      });
      const audit = await API.profileAudit(payload);

      if (audit.status === 'Failed') {
        renderModal('failed', { kind: 'audit', platform: platform, code: 'eval.failed', copy: COPY.auditFailed });
        return { ok: false, code: 'eval.failed' };
      }

      renderModal('completed', { kind: 'audit', platform: platform, audit: audit });
      return { ok: true };
    } catch (err) {
      const code = errCode(err, 'eval.failed');
      const name = modalStateForCode(code);
      renderModal(name, {
        kind: 'audit',
        platform: platform,
        code: code,
        copy: copyForCode(code, 'audit')
      });
      return { ok: false, code: code };
    } finally {
      state.auditInFlight = false;
      updateTrigger();
    }
  }

  // ============================================================
  // SECTION 10 — MESSAGE LISTENER (popup -> content)
  // ============================================================

  /** PING shape consumed by the popup (four required fields kept). */
  function handlePing() {
    const kind = state.initialised ? detectPageKind() : 'unsupported';
    const cards = getCandidateCardElements();
    return {
      status: 'ready',
      cardCount: cards.length,
      isProfilePage: isCandidateProfilePage(),
      hasResume: hasAttachedResumeOnPage(),
      platform: isLinkedInPlatform() ? 'linkedin' : 'naukri',
      supported: state.initialised && (kind === 'profile' || kind === 'cards'),
      initialised: state.initialised
    };
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (request, sender, sendResponse) {
      if (!request || !request.action) return false;

      switch (request.action) {
        case 'PING':
          sendResponse(handlePing());
          return false;

        case 'EVALUATE_CARDS':
          runCardEvaluation().then(sendResponse, function (err) {
            sendResponse({ ok: false, code: errCode(err, 'eval.failed') });
          });
          return true; // async response

        case 'RUN_PROFILE_AUDIT':
          runProfileAudit(request.platform || 'auto').then(sendResponse, function (err) {
            sendResponse({ ok: false, code: errCode(err, 'eval.failed') });
          });
          return true; // async response

        case 'REFRESH_CONTEXT':
          refreshSharedContext().then(sendResponse, function (err) {
            sendResponse({ ok: false, code: errCode(err, 'auth.unavailable') });
          });
          return true; // async response

        default:
          return false;
      }
    });
  }

  // ============================================================
  // SECTION 11 — A11Y (Escape + focus trap) AND BOOTSTRAP
  // ============================================================

  const FOCUSABLE_SELECTOR = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  document.addEventListener('keydown', function (event) {
    const overlay = document.getElementById('pc-audit-modal');
    if (!overlay) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeModal();
      return;
    }

    if (event.key === 'Tab') {
      const focusable = Array.from(overlay.querySelectorAll(FOCUSABLE_SELECTOR))
        .filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (!overlay.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  function bootstrap() {
    mountSurface();
    if (state.initialised) {
      fetchContext().then(function () { mountSurface(); });
    }
  }

  bootstrap();

  /**
   * SPA navigation: badges reset (03 §3.4 — no persistent candidate mapping),
   * open modal closes, and the surface is re-evaluated.
   */
  let lastHref = window.location.href;
  let observerTimer = null;
  if (typeof MutationObserver !== 'undefined' && document.body) {
    const observer = new MutationObserver(function () {
      if (observerTimer) return;
      observerTimer = setTimeout(function () {
        observerTimer = null;
        if (window.location.href !== lastHref) {
          lastHref = window.location.href;
          clearCardBadges();
          state.lastAudit = null;
          state.lastCardSummary = null;
          state.noteDismissed = false;
          if (document.getElementById('pc-audit-modal')) closeModal();
        }
        mountSurface();
      }, 300);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
