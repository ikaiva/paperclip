/* Paperclip landing interactions */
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

  var consent = document.getElementById('waitlistConsent');
  function show(state, message, invalid) {
    status.textContent = message;
    status.classList.toggle('is-error', state === 'error');
    input.disabled = consent.disabled = submitBtn.disabled = state === 'loading';
    for (const field of [input, consent]) field.removeAttribute('aria-invalid');
    if (invalid) {
      invalid.setAttribute('aria-invalid', 'true');
      invalid.focus();
    }
  }

  if (form && input && status && consent && submitBtn) {
    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      if (submitBtn.disabled) return;
      const email = input.value.trim().toLowerCase();
      if (!email) return show('error','Enter your work email address to join the waitlist.',input);
      if (email.length > 254 || /\.\.|\.@/.test(email) ||
          !/^[a-z0-9_][a-z0-9_.+'%-]{0,63}@[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)) {
        return show('error','That does not look like a valid email address.',input);
      }
      if (!consent.checked) return show('error','Please confirm you want Paperclip updates.',consent);
      show('loading','Joining the waitlist…');
      try {
        const response = await fetch('/api/waitlist', {
          method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit',
          signal:AbortSignal.timeout(14000),
          body:JSON.stringify({email,consent:true,website:form.elements.website.value})
        });
        if (response.status === 429) return show('error','Too many attempts. Please retry in 10 minutes.');
        const { result } = await response.json();
        if (response.status === 201 && result === 'joined') {
          form.reset();
          return show('success',"You're on the list. We'll be in touch.");
        }
        if (response.status === 200 && result === 'duplicate') {
          form.reset();
          return show('duplicate','This email is already registered. Your subscription preferences are unchanged.');
        }
        if (response.status === 400) return show('error','Please check your email and consent and try again.');
      } catch { /* Keep input for retry. */ }
      show('error',"We couldn't confirm your signup. Please try again.");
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

  // One greeting. Leaving early always settles the companion for this visit.
  var guest = document.querySelector('.hero-visual > .companion');
  var motion = window.matchMedia && window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)');
  if (guest && motion && motion.matches && motion.addEventListener && !document.hidden && 'IntersectionObserver' in window) {
    function settle() {
      greeting.disconnect();
      guest.classList.remove('greeting');
      motion.removeEventListener('change', settle);
      document.removeEventListener('visibilitychange', settle);
      guest.removeEventListener('animationend', settle);
      guest.removeEventListener('animationcancel', settle);
    }
    var greeting = new IntersectionObserver(function (entries) {
      if (!entries[entries.length - 1].isIntersecting || document.hidden || !motion.matches) return settle();
      guest.classList.add('greeting');
    });
    guest.addEventListener('animationend', settle);
    guest.addEventListener('animationcancel', settle);
    motion.addEventListener('change', settle);
    document.addEventListener('visibilitychange', settle);
    greeting.observe(guest);
  }
})();
