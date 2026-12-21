/* =============================================================================
   PAPERCLIP LANDING — interactions
   Dependencies: none. No network, no storage, no analytics.

   Waitlist status: STUBBED. The form validates client-side and then states
   honestly that nothing was sent or saved (no backend exists yet). Loading
   and success states are implemented as reserved state names but are never
   entered by the stub — entering them without a real request would be a fake
   interaction. To wire up: replace submitWaitlist() with a real call and let
   it drive 'loading' → 'success' | 'error'.
   ============================================================================= */
(function () {
  'use strict';

  /* ------------------------------------------------------------ year */
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------- mobile navigation menu */
  var navToggle = document.getElementById('navToggle');
  var navMenu = document.getElementById('navMenu');

  function closeMenu() {
    if (!navToggle || !navMenu) return;
    navMenu.hidden = true;
    navToggle.setAttribute('aria-expanded', 'false');
  }

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', function () {
      var open = navToggle.getAttribute('aria-expanded') === 'true';
      navMenu.hidden = open;
      navToggle.setAttribute('aria-expanded', String(!open));
    });
    navMenu.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !navMenu.hidden) {
        closeMenu();
        navToggle.focus();
      }
    });
  }

  /* ------------------------------------------------------ FAQ accordion */
  // Native buttons keep keyboard support free: Enter/Space toggle.
  Array.prototype.forEach.call(
    document.querySelectorAll('.faq-trigger'),
    function (btn) {
      btn.addEventListener('click', function () {
        var expanded = btn.getAttribute('aria-expanded') === 'true';
        var panel = document.getElementById(btn.getAttribute('aria-controls'));
        btn.setAttribute('aria-expanded', String(!expanded));
        if (panel) panel.hidden = expanded;
      });
    }
  );

  /* --------------------------------------------------------- waitlist */
  var form = document.getElementById('waitlistForm');
  var input = document.getElementById('waitlistEmail');
  var status = document.getElementById('waitlistStatus');
  var submitBtn = document.getElementById('waitlistSubmit');

  function looksLikeEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  // Reserved state names for the real integration: 'idle' | 'loading' |
  // 'success' | 'error'. The stub only produces 'idle' | 'error' | 'stub'.
  function setFormState(state, message) {
    if (!status) return;
    status.textContent = message || '';
    status.classList.toggle('is-error', state === 'error');
    if (submitBtn) submitBtn.disabled = state === 'loading';
    if (input) {
      if (state === 'error') input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  // INTEGRATION POINT — replace with a real endpoint call when the waitlist
  // backend exists. Never resolve success without a real stored registration.
  function submitWaitlist() {
    return Promise.resolve({ ok: false, reason: 'not-connected' });
  }

  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!input) return;

      var value = (input.value || '').trim();
      if (!value) {
        setFormState('error', 'Enter your work email address to join the waitlist.');
        input.focus();
        return;
      }
      if (!looksLikeEmail(value)) {
        setFormState('error', 'That does not look like a valid email address.');
        input.focus();
        return;
      }

      submitWaitlist().then(function (result) {
        if (result && result.ok) {
          // Only reachable with a real backend response.
          setFormState('success', "You're on the list. We'll be in touch at launch.");
        } else {
          // Honest stub: no request was made, nothing was stored.
          setFormState(
            'stub',
            "The waitlist isn't connected yet — your address was not sent or saved. Please check back soon."
          );
        }
      });
    });
  }

  /* ------------------------------------- subtle entrance (progressive) */
  var revealEls = document.querySelectorAll('[data-reveal]');
  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion || !('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(revealEls, function (el) {
      el.classList.add('is-visible');
    });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    Array.prototype.forEach.call(revealEls, function (el) { io.observe(el); });
  }
})();
